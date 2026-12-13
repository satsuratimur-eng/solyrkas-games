#!/usr/bin/env bash
echo "Запуск локального сервера Solyrka's Games..."
(sleep 1 && xdg-open http://localhost:8080/index.html 2>/dev/null || open http://localhost:8080/index.html 2>/dev/null) &
python3 -m http.server 8080
