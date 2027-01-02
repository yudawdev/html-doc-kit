"""Allow `python3 -m platepress` invocation."""

from . import cli_main

if __name__ == "__main__":
    raise SystemExit(cli_main())
