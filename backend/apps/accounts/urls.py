from django.urls import path

from apps.accounts import views as v

urlpatterns = [
    path("auth/csrf", v.CsrfView.as_view(), name="auth-csrf"),
    path("auth/register", v.RegisterView.as_view(), name="auth-register"),
    path("auth/verify-email", v.VerifyEmailView.as_view(), name="auth-verify-email"),
    path("auth/verify-email/resend", v.ResendVerificationView.as_view(), name="auth-verify-resend"),
    path("auth/login", v.LoginView.as_view(), name="auth-login"),
    path("auth/logout", v.LogoutView.as_view(), name="auth-logout"),
    path("auth/session", v.SessionView.as_view(), name="auth-session"),
    path(
        "auth/password-reset/request",
        v.PasswordResetRequestView.as_view(),
        name="auth-reset-request",
    ),
    path(
        "auth/password-reset/confirm",
        v.PasswordResetConfirmView.as_view(),
        name="auth-reset-confirm",
    ),
    path("auth/mfa/setup", v.MfaSetupView.as_view(), name="auth-mfa-setup"),
    path("auth/mfa/confirm", v.MfaConfirmView.as_view(), name="auth-mfa-confirm"),
    path("auth/mfa/verify", v.MfaVerifyView.as_view(), name="auth-mfa-verify"),
    path("me", v.MeView.as_view(), name="me"),
    path("me/change-password", v.ChangePasswordView.as_view(), name="me-change-password"),
    path("me/export", v.ExportView.as_view(), name="me-export"),
    path("me/sessions", v.SessionListView.as_view(), name="me-sessions"),
    path("me/sessions/<uuid:session_id>", v.SessionDetailView.as_view(), name="me-session"),
    path("me/reports", v.MyReportsView.as_view(), name="me-reports"),
    path("me/saved-places", v.SavedPlaceListView.as_view(), name="me-saved-places"),
    path(
        "me/saved-places/<uuid:saved_id>", v.SavedPlaceDetailView.as_view(), name="me-saved-place"
    ),
]
