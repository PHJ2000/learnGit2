class Invalid(ValueError):
    """A user-facing input or practice error."""


def require(allowed: object, why: str) -> None:
    if not allowed:
        raise Invalid(why)
