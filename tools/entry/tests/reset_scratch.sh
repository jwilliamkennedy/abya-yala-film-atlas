#!/bin/sh
# Put the scratch research copy, the scratch site clone and their local bare origins back to where they started.
# usage: tests/reset_scratch.sh <scratch research repo> <research start commit> <scratch site clone> <site start commit>
set -e
R=$1; R0=$2; S=$3; S0=$4; T=$(dirname "$S")
git -C "$R" reset -q --hard "$R0" && git -C "$R" clean -qfd atlas
git -C "$T/research-remote.git" update-ref refs/heads/main "$R0"
git -C "$S" reset -q --hard "$S0"
git -C "$T/site-remote.git" update-ref "refs/heads/$(git -C "$S" rev-parse --abbrev-ref HEAD)" "$S0"
echo reset
