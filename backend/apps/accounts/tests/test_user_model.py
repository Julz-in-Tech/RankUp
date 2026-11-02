import pytest
from django.db import IntegrityError

from apps.accounts.models import User

pytestmark = pytest.mark.django_db


def test_email_is_stored_lowercase():
    user = User.objects.create_user("Lerato@Example.COM", "a-long-test-password")
    assert user.email == "lerato@example.com"


def test_email_is_unique_regardless_of_case():
    User.objects.create_user("lerato@example.com", "a-long-test-password")
    with pytest.raises(IntegrityError):
        User.objects.create_user("LERATO@example.com", "a-long-test-password")


def test_password_is_hashed_with_argon2id():
    user = User.objects.create_user("thabo@example.com", "a-long-test-password")
    assert user.password.startswith("argon2$argon2id$")
    assert "a-long-test-password" not in user.password
    assert user.check_password("a-long-test-password")


def test_new_users_are_passengers_without_staff_access():
    user = User.objects.create_user("thabo@example.com", "a-long-test-password")
    assert user.role == User.Role.USER
    assert not user.is_staff
    assert not user.is_superuser
    assert not user.is_staff_role


def test_superuser_is_admin():
    user = User.objects.create_superuser("admin@example.com", "a-long-test-password")
    assert user.role == User.Role.ADMIN
    assert user.is_staff_role


def test_login_lookup_ignores_case():
    User.objects.create_user("naledi@example.com", "a-long-test-password")
    assert User.objects.get_by_natural_key("Naledi@Example.com").email == "naledi@example.com"
