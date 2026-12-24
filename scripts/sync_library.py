#!/usr/bin/env python3
"""Synchronize the tblBiblioteca Excel table to Supabase (upsert-only)."""

from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

import requests
from openpyxl import load_workbook
from openpyxl.utils.cell import range_boundaries

TABLE_NAME = "tblBiblioteca"
SHEET_NAME = "Planilha1"
BOOKS_ENDPOINT = "/rest/v1/livros"
LOGS_ENDPOINT = "/rest/v1/sync_logs"

TEXT_FIELDS = {
    "titulo", "subtitulo", "autor", "editora", "isbn", "genero",
    "subgenero", "idioma", "idioma_original", "status_leitura",
    "observacoes", "pais_autor", "capa_url",
}
INTEGER_FIELDS = {"id_excel", "ano_publicacao", "edicao", "numero_paginas"}
EXPECTED_FIELDS = TEXT_FIELDS | INTEGER_FIELDS
BATCH_SIZE = 100
COVER_BASE_URL = "https://raw.githubusercontent.com/IsraelCoffee/acervo-minha-estante/main/livros"


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def required_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Variável obrigatória ausente: {name}")
    return value


def parse_integer(value: Any, field: str, row_number: int) -> int | None:
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if isinstance(value, bool):
        raise ValueError(f"Valor inválido em {field}, linha {row_number}.")
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(
            f"Valor não numérico em {field}, linha {row_number}: {value!r}"
        ) from exc
    if not number.is_integer():
        raise ValueError(
            f"Valor não inteiro em {field}, linha {row_number}: {value!r}"
        )
    return int(number)


def parse_text(value: Any) -> str | None:
    if value is None:
        return None
    result = str(value).strip()
    return result or None


def read_workbook(path: Path, owner_id: str) -> list[dict[str, Any]]:
    if not path.is_file():
        raise FileNotFoundError(f"Planilha não encontrada: {path}")

    workbook = load_workbook(path, read_only=False, data_only=True)
    try:
        if SHEET_NAME not in workbook.sheetnames:
            raise ValueError(f"A aba '{SHEET_NAME}' não foi encontrada.")
        worksheet = workbook[SHEET_NAME]
        if TABLE_NAME not in worksheet.tables:
            raise ValueError(
                f"A tabela estruturada '{TABLE_NAME}' não foi encontrada "
                f"na aba '{SHEET_NAME}'."
            )

        table = worksheet.tables[TABLE_NAME]
        min_col, min_row, max_col, max_row = range_boundaries(table.ref)
        headers = [
            worksheet.cell(row=min_row, column=col).value
            for col in range(min_col, max_col + 1)
        ]
        headers = [
            str(header).strip() if header is not None else ""
            for header in headers
        ]

        missing = sorted(EXPECTED_FIELDS - set(headers))
        if missing:
            raise ValueError(
                "A tabela Excel não contém todas as colunas esperadas: "
                + ", ".join(missing)
            )

        rows: list[dict[str, Any]] = []
        seen_ids: set[int] = set()

        for excel_row in range(min_row + 1, max_row + 1):
            values = {
                header: worksheet.cell(
                    row=excel_row, column=min_col + index
                ).value
                for index, header in enumerate(headers)
                if header
            }
            if all(
                value is None or (isinstance(value, str) and not value.strip())
                for value in values.values()
            ):
                continue

            record: dict[str, Any] = {}
            for field in EXPECTED_FIELDS:
                value = values.get(field)
                if field in INTEGER_FIELDS:
                    record[field] = parse_integer(value, field, excel_row)
                else:
                    record[field] = parse_text(value)

            book_id = record["id_excel"]
            if book_id is None or book_id <= 0:
                raise ValueError(f"id_excel ausente ou inválido na linha {excel_row}.")
            if book_id in seen_ids:
                raise ValueError(f"id_excel duplicado na planilha: {book_id}.")
            seen_ids.add(book_id)

            if not record["titulo"]:
                raise ValueError(
                    f"Título vazio na linha {excel_row} (id_excel={book_id})."
                )

            # Store covers in the separate public image repository and expose them
            # through the existing public-view field used by the website.
            if not record["capa_url"]:
                record["capa_url"] = f"{COVER_BASE_URL}/{book_id:03d}/capa.webp"

            record["owner_id"] = owner_id
            record["synced_at"] = now_iso()
            record["updated_at"] = now_iso()
            rows.append(record)

        if not rows:
            raise ValueError("A tabela tblBiblioteca não contém livros para sincronizar.")

        return sorted(rows, key=lambda item: item["id_excel"])
    finally:
        workbook.close()


def supabase_request(
    method: str,
    endpoint: str,
    *,
    api_url: str,
    api_key: str,
    params: dict[str, str] | None = None,
    payload: Any = None,
    prefer: str | None = None,
) -> requests.Response:
    headers = {
        # Supabase sb_secret_* keys belong in apikey, not Authorization: Bearer.
        "apikey": api_key,
        "Accept": "application/json",
    }
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if prefer:
        headers["Prefer"] = prefer

    response = requests.request(
        method,
        f"{api_url.rstrip('/')}{endpoint}",
        headers=headers,
        params=params,
        json=payload,
        timeout=(15, 90),
    )
    if not response.ok:
        detail = response.text[:2000]
        raise RuntimeError(
            f"Supabase retornou HTTP {response.status_code} em {endpoint}: {detail}"
        )
    return response


def upsert_books(rows: list[dict[str, Any]], api_url: str, api_key: str) -> int:
    processed = 0
    for start in range(0, len(rows), BATCH_SIZE):
        batch = rows[start : start + BATCH_SIZE]
        supabase_request(
            "POST",
            BOOKS_ENDPOINT,
            api_url=api_url,
            api_key=api_key,
            params={"on_conflict": "owner_id,id_excel"},
            payload=batch,
            prefer="resolution=merge-duplicates,return=minimal",
        )
        processed += len(batch)
        print(f"Livros enviados ao Supabase: {processed}/{len(rows)}")
    return processed


def write_sync_log(
    *,
    api_url: str,
    api_key: str,
    owner_id: str,
    started_at: str,
    status: str,
    total_books: int,
    error_message: str | None = None,
) -> None:
    payload = {
        "owner_id": owner_id,
        "started_at": started_at,
        "completed_at": now_iso(),
        "status": status,
        "total_livros": total_books,
        "error_message": error_message[:2000] if error_message else None,
    }
    supabase_request(
        "POST",
        LOGS_ENDPOINT,
        api_url=api_url,
        api_key=api_key,
        payload=payload,
        prefer="return=minimal",
    )


def main() -> int:
    started_at = now_iso()
    api_url = required_env("SUPABASE_URL")
    api_key = required_env("SUPABASE_SECRET_KEY")
    owner_id = str(UUID(required_env("SUPABASE_OWNER_ID")))
    workbook_path = Path(required_env("BIBLIOTECA_XLSX_PATH"))
    total_books = 0

    try:
        print("Lendo a tabela estruturada tblBiblioteca...")
        rows = read_workbook(workbook_path, owner_id)
        print(f"Planilha validada: {len(rows)} livros encontrados.")
        covers_with_url = sum(bool(row["capa_url"]) for row in rows)
        print(f"URLs de capas atribuídas: {covers_with_url}/{len(rows)}")

        total_books = upsert_books(rows, api_url, api_key)
        write_sync_log(
            api_url=api_url,
            api_key=api_key,
            owner_id=owner_id,
            started_at=started_at,
            status="success",
            total_books=total_books,
        )
        print(
            f"Sincronização concluída. {total_books} livros inseridos/atualizados. "
            "Nenhum registro ausente na planilha foi excluído do banco."
        )
        return 0
    except Exception as exc:
        message = f"{type(exc).__name__}: {exc}"
        print(f"ERRO NA SINCRONIZAÇÃO: {message}", file=sys.stderr)
        try:
            write_sync_log(
                api_url=api_url,
                api_key=api_key,
                owner_id=owner_id,
                started_at=started_at,
                status="error",
                total_books=total_books,
                error_message=message,
            )
        except Exception as log_exc:
            print(
                f"Não foi possível registrar o erro em sync_logs: {log_exc}",
                file=sys.stderr,
            )
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
