from typing import Any

from pydantic import Field


def _remove_default(schema: dict[str, Any]) -> None:
    schema.pop("default", None)


def not_sent() -> Any:
    """Default for PATCH fields that can be left out but can't be sent as null.

    Declare the field WITHOUT `| None`: Pydantic doesn't validate defaults, so None only
    means "not sent", while a null in the body is a 422. Read the body with
    `model_dump(exclude_unset=True)`, so that None never gets out of the schema.

    The default is removed from the OpenAPI docs: `default: null` would tell clients that
    they can send it.
    """
    return Field(default=None, json_schema_extra=_remove_default)
