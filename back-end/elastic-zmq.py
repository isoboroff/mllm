from functools import partial
import zmq
from openai import AzureOpenAI
import json
import multiprocessing
from elasticsearch import Elasticsearch
from elasticsearch.dsl import Search, Document
from elasticsearch.dsl.query import Match

import settings as config

# Set up the search databases
# this is the security params for IR
es = Elasticsearch(
    f'{config.ELASTIC_PROTO}://{config.ELASTIC_HOST}:{config.ELASTIC_PORT}',
#     http_auth=('elastic', ELASTIC_PW),
#     ssl_assert_fingerprint=config.CERT_FINGERPRINT,
    retry_on_timeout=True,
    max_retries=10,
    request_timeout=30)


def search(index, shared_docs, shared_scores, query, limit=100):
    #results = dbs[lang].search(query).limit(100).to_list()
    search = Search(using=es, index=index) \
        .params(size=100) \
        .query(Match('text', query))
    
    rank = 0
    for hit in search:
        rank += 1
        docid = hit.meta.id
        if docid not in shared_docs:
            shared_docs[docid] = hit.to_dict()
        shared_scores[docid] = shared_scores.get(docid, 0) + (1.0 / (rank + 1.0))


def openai_worker(client, question):
    query_prompt = '''
I am searching for answers to a complex question.  Such questions are not usually answered by a
single web page, and are frequently not well answered by current LLMs.  I am performing a web
search for answers to this question.  Create five search queries that will help me find the best
answers to my question.  The queries should be specific and different from each other.  I do not
want queries that are simply rewordings of each other, or of the question, but instead queries
that might surface answers to the question in different contexts.
The question is: '{question}'
Format your response as a JSON list of five strings.
'''

    print('asking the LLM for some queries')
    search_queries = client.chat.completions.create(
        model='gpt-4o',
        messages=[
            {'role': 'system', 'content': 'You are web search engine designed to provide query suggestions.'},
            {'role': 'user', 'content': query_prompt.format(question=question)}
        ])
    try:
        choices = search_queries.choices[0].message.content.replace(
            '```json', '').replace('```', '')
        query_list = json.loads(choices)
    except json.JSONDecodeError:
        query_list = []
    query_list.append(question)
    return query_list

if __name__ == '__main__':
    context = zmq.Context()
    socket = context.socket(zmq.REP)
    socket.bind("tcp://*:5555")
    print('Socket set up')

    index_names = set(es.indices.get_alias(index="*").keys())
    print(f'Indexes: {list(index_names)}')

    # Initialize the Azure OpenAI client
    azure_client = AzureOpenAI(
        api_key='4432aede51f44c26bbf667385b53af63',
        azure_endpoint='https://trec-gpt-4.openai.azure.com/',
        azure_deployment='trec-gpt4o',
        api_version='2023-07-01-preview',  # Or your preferred api_version
        timeout=30,  # Timeout in seconds
        max_retries=3,  # Maximum number of retries
    )
    print('OpenAI client up')

    def reply(serializable_thing):
        socket.send(json.dumps(serializable_thing).encode())

    print('Ready to go!')
    while True:
        message = socket.recv().decode('utf-8')
        message = json.loads(message)

        print(f'Received message: {message}')

        if message.get('type', None) == 'collections':
            results = { name: name for name in sorted(index_names) } 
            reply(results)

        elif message.get('type', None) == 'document':
            message = message.get('payload', None)
            if 'language' not in message:
                reply(f'language missing')
                continue
            if message['language'] not in index_names:
                reply(f'bad search language {message["language"]}')
                continue

            doc = Document.get(message['doc'], using=es, index=message['language'])
            doc = doc.to_dict()
            doc['doc_id'] = message['doc']
            print('doc is', doc)
            reply(doc)

        elif message.get('type', None) == 'search':
            message = message.get('payload', None)
            if 'language' not in message:
                reply(f'language missing')
                continue
            if message['language'] not in index_names:
                reply(f'bad search language {message["language"]}')
                continue

            query_list = openai_worker(azure_client, message['question'])

            docs = {}
            scores = {}
            for query in query_list:
                print(f'Search: "{query}"')
                search(message['language'], docs, scores, query)
    
            sorted_scores = sorted(scores.items(), key=lambda x: x[1], reverse=True)
            results = { 'docs': {id: doc for id, doc in docs.items()}, 'scores': sorted_scores }

            reply(results)

        else:
            reply(f'bad message {message}')