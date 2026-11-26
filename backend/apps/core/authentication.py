"""Cookie-session authentication that answers "not signed in" with 401, as the API
contract says. (DRF's own SessionAuthentication gives 403, because it has no
WWW-Authenticate header to send; this one names the scheme, so DRF keeps 401.)"""

from rest_framework.authentication import SessionAuthentication


class SessionAuth(SessionAuthentication):
    def authenticate_header(self, request):
        return 'Session realm="api"'
