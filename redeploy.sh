#!/bin/sh
set -eu
bun run build
cp -a ./out/. /opt/antmedia/webapps/root/
