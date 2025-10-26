from pathlib import Path
import random
import secrets
import os
import json
import time
import zmq
from openai import OpenAI, AzureOpenAI
from azure.ai.inference.models import SystemMessage, UserMessage
from azure.ai.inference import ChatCompletionsClient
from azure.core.credentials import AzureKeyCredential


from flask import Flask, abort, jsonify, redirect, send_from_directory, request, session, url_for
from flask_login import (
    LoginManager,
    current_user,
    login_required,
    login_user,
    logout_user,
)
from webargs import fields, validate
from webargs.flaskparser import use_args
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding

from user import User

# Set up Flask app
app = Flask(__name__, static_folder='../front-end/dist', static_url_path='/')
app.config.from_pyfile('settings.py')
app.config.update({'SECRET_KEY': secrets.token_hex()})
if 'LOGLEVEL' in app.config:
    app.logger.setLevel(app.config['LOGLEVEL'])

Path(app.config['SAVE']).mkdir(exist_ok=True)

if 'TZ' in app.config:
    os.environ['TZ'] = app.config['TZ']
    time.tzset()

# Set up flask-login
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

@login_manager.user_loader
def load_user(id):
    return User.get(id)

# Set up search
zmq_context = zmq.Context()
socket = zmq_context.socket(zmq.REQ)
socket.connect('tcp://localhost:5555')

# Initialize the Azure OpenAI client
trec_gpt_4_client = AzureOpenAI(
    api_key=os.environ['AZURE_API_KEY'],
    azure_endpoint=os.environ['AZURE_ENDPOINT'],
    azure_deployment = "trec-gpt4o",
    api_version="2024-12-01-preview",  # Or your preferred api_version
    timeout=30,  # Timeout in seconds
    max_retries=3,  # Maximum number of retries
)
trec_gpt_5_client = AzureOpenAI(
    api_key=os.environ['AZURE_API_KEY'],
    azure_endpoint=os.environ['AZURE_ENDPOINT'],
    azure_deployment="gpt-5-nano",
    api_version="2024-12-01-preview",  # Or your preferred api_version

    timeout=30,  # Timeout in seconds
    max_retries=3,  # Maximum number of retries
)
trec_phi4_client = ChatCompletionsClient(
    endpoint=os.environ['AZURE_ENDPOINT'],
    credential=AzureKeyCredential(os.environ['AZURE_API_KEY'],),
    api_version="2024-05-01-preview",
)
qwen_client = OpenAI(
    # This is the default and can be omitted
    api_key="no-api-key",
    base_url="http://localhost:8888/v1"
)

# This function decrypts a message using the app's private key
# Source: https://elc.github.io/python-security/chapters/07_Asymmetric_Encryption.html
# In this skeleton, this is used to decrypt the username stored in the flask session
def app_decrypt(message):
    password = app.config.get('PRIVATE_KEY_PASSWORD', None)
    if not password:
        password = os.getenv('PRIVATE_KEY_PASSWORD')
    key_pem = Path(app.config['PRIVATE_KEY_FILE']).read_bytes()
    try:
        key = serialization.load_pem_private_key(
            key_pem,
            password=password
        )
    except ValueError:
        raise ValueError('Error loading private key')
    try:
        decrypted = key.decrypt(message,
                                padding.OAEP(
                                    mgf=padding.MGF1(algorithm=hashes.SHA256()),
                                    algorithm=hashes.SHA256(),
                                    label=None)
        )
    except ValueError:
        raise ValueError('Decryption failed')
    return decrypted

@app.route('/')
@login_required
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/login')
@use_args({"u": fields.Str(),
           }, location="query")
def login(args):
    if app.debug:
        username = 'ian.soboroff@nist.gov'
        user = User.get(username)
        if user:
            login_user(user)
            session['username'] = user.id
            return redirect(url_for('index'))
        else:
            abort(401)

    # The username is put into the session by the login.gov proxy
    try:
        encrypted_username = bytes.fromhex(args['u'])
        app.logger.debug(f'Got enc username {encrypted_username}')
    except KeyError:
        return redirect(app.config['LOGIN_PROXY_URL'])

    try:
        username = app_decrypt(encrypted_username).decode('utf-8')
        app.logger.debug(f'Decrypted; {username}')
    except ValueError as e:
        app.logger.warning(f'Login decrypt fail: {e}')
        return redirect(app.config['LOGIN_PROXY_URL'])

    user = User.get(username)

    if user:
        app.logger.debug(f'User is {user.id}')
        login_user(user)
        return redirect(url_for('index'))
    else:
        app.logger.debug(f'No such user {username}')
        return redirect(app.config['LOGIN_PROXY_URL'])

@app.route('/logout', methods=['GET', 'POST'])
@login_required
def logout():
    logout_user()
    return redirect(app.config['LOGIN_PROXY_URL'])

@app.route('/gpt4o', methods=['POST'])
@login_required
def send_azure_gpt4o():
    data = request.json
    response = trec_gpt_4_client.chat.completions.create(
        messages=[
            { "role": "system",
              "content": "You are a helpful assistant.",
            },
            { "role": "user",
              "content": data['question'],
            }
        ],
        model='gpt-4o')

    return jsonify(response.choices[0].message.content)

@app.route('/gpt5nano', methods=['POST'])
@login_required
def send_azure_gpt5nano():
    data = request.json
    response = trec_gpt_5_client.chat.completions.create(
        messages=[
            {
                "role": "system",
                "content": "You are a helpful assistant.",
            },
            {
                "role": "user",
                "content": data['question'],
            }
        ],
        max_completion_tokens=16384,
        model='gpt-5-nano'
    )

    return jsonify(response.choices[0].message.content)

@app.route('/phi4', methods=['POST'])
@login_required
def send_azure_phi4():
    # return jsonify('phi4 under construction')
    data = request.json
    # Make a request to the chat completions endpoint
    response = trec_phi4_client.complete(
        messages=[
            SystemMessage(content="You are a helpful assistant."),
            UserMessage(content=data['question']),
        ],
        model="Phi-4")
    return jsonify(response.choices[0].message.content)



@app.route('/qwen', methods=['POST'])
@login_required
def send_qwen():
    data = request.json
    response = qwen_client.chat.completions.create(
        model="Qwen2.5 Coder 14B",
        messages=[
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": data['question']}
        ])
    return jsonify(response.choices[0].message.content)

@app.route('/save', methods=['POST'])
@login_required
def save():
    data = request.json
    user = current_user
    try:
        with open(app.config['SAVE'] / f'{user.id}.log', 'a') as logfile:
            log_entry = {
                'stamp': time.time(),
                'data': data
            }
            print(json.dumps(log_entry), file=logfile)
        return 'ok', 200
    except Exception as e:
        app.logger.error(e)
        return 'Error saving data', 500

questions = []
with open('questions', 'r') as fp:
    questions = fp.readlines()

@app.route('/random_question', methods=['GET'])
@login_required
def random_question():
    return random.choice(questions)

query_prompt = '''
I am searching for answers to a complex question.  Such questions are not usually answered by a 
single web page, and are frequently not well answered by current LLMs.  I am performing a web
search for answers to this question.  Create five search queries that will help me find the best 
answers to my question.  The queries should be specific and different from each other.  I do not
want queries that are simply rewordings of each other, or of the question, but instead queries
that might surface answers to the question in different contexts.
The question is: "{question}"
Format your response as a JSON list of five strings.
'''

@app.route('/search', methods=['POST'])
# @login_required
def do_search():
    data = request.json
    # data is {'question': 'a query', 'language': 'the language'}
    app.logger.info(data)

    if 'index' not in data:
        data['index'] = app.config['INDEX']

    socket.send(json.dumps({ 'type': 'search', 'payload': data }).encode())
    results = socket.recv().decode('utf-8')
    results = json.loads(results)
    return results


@app.route('/getdoc', methods=['GET'])
# @login_required
def get_doc():
    app.logger.info(request)
    docid = request.args.get('doc')
    lang = request.args.get('language')
    if not docid:
        return 'No doc', 200
    payload = { 'doc': docid }
    if lang:
        payload['language'] = lang
    socket.send(json.dumps({ 'type': 'document', 'payload': payload}).encode())
    results = socket.recv().decode('utf-8')
    results = json.loads(results)
    return results



if __name__ == '__main__':
    app.run(debug=True)


