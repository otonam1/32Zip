# 32zip 2.0

Кроссплатформенный графический архиватор на PySide6 с движком 7-Zip.

## Поддержка форматов
Используется внешний движок 7-Zip (7zz), поэтому доступны форматы, поддерживаемые его сборкой: 7z, ZIP, TAR, GZIP, BZIP2, XZ, ISO, CAB и другие. RAR поддерживается для просмотра/извлечения в пределах возможностей установленной версии 7-Zip. Создавать RAR-архивы 7-Zip не умеет; для этого нужна лицензированная программа WinRAR/RAR.

## Запуск из исходников
Python 3.10+ и установленный 7-Zip CLI (`7zz` или `7z`) в PATH:

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python main.py
```

## GitHub Actions
Workflow: `.github/workflows/build.yml`.
Запуск вручную: Actions → Build 32zip → Run workflow.
Также запуск по тегу `v*` создаёт GitHub Release.

Сборки Windows, Linux и macOS включают CLI-движок 7-Zip рядом с приложением.
Для macOS/Linux workflow использует Homebrew/apt, Windows — Chocolatey.

## Ограничения
Это самостоятельный GUI-клиент, а не реализация алгоритмов 7-Zip. Совместимость с форматами и RAR зависит от поставляемой версии 7-Zip. Создание RAR не поддерживается. Для коммерческого распространения проверьте условия лицензий 7-Zip и всех поставляемых компонентов.
