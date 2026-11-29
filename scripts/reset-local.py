"""Recreate the local Compose project and its volumes."""

import json
import subprocess
from pathlib import Path


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    compose = ["docker", "compose", "--env-file", ".env"]
    try:
        config = json.loads(
            subprocess.check_output([*compose, "config", "--format", "json"], cwd=root)
        )
        environment = config["services"].get("backend", {}).get("environment", {})
        if (
            environment.get("ENVIRONMENT") != "local"
            or "SEED_DEMO_DATA" not in environment
        ):
            raise SystemExit("Reset requires the local Compose configuration.")

        subprocess.run([*compose, "down", "--volumes"], cwd=root, check=True)
        subprocess.run([*compose, "up", "--build", "--wait"], cwd=root, check=True)
    except FileNotFoundError:
        raise SystemExit("Docker Compose is required.") from None
    except subprocess.CalledProcessError as exc:
        raise SystemExit(exc.returncode) from None


if __name__ == "__main__":
    main()
