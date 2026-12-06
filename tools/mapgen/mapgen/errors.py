"""Exception type for problems the user must fix (bad config, missing data, QA failure)."""


class MapgenError(Exception):
    """A configuration, data or validation problem. The CLI prints it and exits 2."""
