#!/usr/bin/env bash
set -eu

export LD_PRELOAD="@sessionLockLib@${LD_PRELOAD:+:$LD_PRELOAD}"
export FONTCONFIG_FILE="@fontconfigFile@"
exec @lock@ "$@"
