from django.contrib.auth.hashers import BCryptPasswordHasher


def _cut(password):
    """bcrypt only ever read the first 72 bytes (as the Node app did); bcrypt>=5 raises instead."""
    return password.encode()[:72].decode("utf-8", "ignore")


class LegacyBCryptHasher(BCryptPasswordHasher):
    """Verifies bcrypt hashes migrated from the Node app; Django re-hashes them with PBKDF2 at next login."""

    def encode(self, password, salt):
        return super().encode(_cut(password), salt)

    def verify(self, password, encoded):
        return super().verify(_cut(password), encoded)
