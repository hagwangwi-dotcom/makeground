#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js가 필요해요. https://nodejs.org 에서 설치한 뒤 다시 실행해 주세요."; read; exit; }
node server.js
