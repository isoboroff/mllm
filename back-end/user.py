from flask_login import UserMixin


class User(UserMixin):

    """Custom User class."""

    def __init__(self, username, name, email, dest):
        self.id = email
        self.username = username
        self.name = name
        self.email = email
        self.destination = dest

    def claims(self):
        """Use this method to render all assigned claims on profile page."""
        return {'name': self.name,
                'email': self.email}.items()

    @staticmethod
    def get(email):
        result = USERS_DB.get(email)
        return result

    def get_id(self):
        return self.email

    @staticmethod
    def create(username, name, email):
        USERS_DB[email] = User(username, name, email)
        return USERS_DB[email]

# Simulate user database
USERS_DB = { 
    'ian.soboroff@nist.gov': User('ian', 'Ian', 'ian.soboroff@nist.gov', 'mllm'),
}
