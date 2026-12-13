@echo off
echo Запуск локального сервера Solyrka's Games...
start http://localhost:8080/index.html
python -m http.server 8080
