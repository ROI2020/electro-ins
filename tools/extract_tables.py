#!/usr/bin/env python3
"""
Extracts the regulatory tables and default inputs from the reference workbook
("Calculadora AEA 771") into api/src/data/tables.json.

Every number in tables.json comes from a cell of the workbook; the cell range of
each table is recorded under "source". Only the English labels are added here.

Usage (optional - tables.json is already generated):
    python tools/extract_tables.py "path/to/Calculadora AEA 771.xlsx"
Requires: Python 3 + openpyxl.
"""
import json
import sys
import warnings
from pathlib import Path

from openpyxl import load_workbook

warnings.filterwarnings("ignore")

ROOM_TYPE_EN = {
    "SALA": "Living / Dining room / Study",
    "DOR": "Bedroom",
    "COC": "Kitchen",
    "BAN": "Bathroom",
    "VES": "Vestibule / Hall / Garage / Gallery",
    "PAS": "Corridor / Balcony / Atrium",
    "LAV": "Laundry room",
    "OTRO": "Other (no minimum)",
}
GRADE_EN = {"Mínimo": "Minimum", "Medio": "Medium", "Elevado": "High", "Superior": "Superior"}
GRADE_CODE = {"Mínimo": "MINIMO", "Medio": "MEDIO", "Elevado": "ELEVADO", "Superior": "SUPERIOR"}
CIRCUIT_EN = {
    "IUG": "General-use lighting",
    "TUG": "General-use sockets",
    "IUE": "Special-use lighting",
    "TUE": "Special-use sockets",
    "MBTF": "Supply to functional extra-low-voltage sources",
    "APM": "Small motors supply",
    "ATE": "Stabilised-voltage supply",
    "MBTS": "Extra-low-voltage circuit without earthing",
    "ACU": "Single-load supply",
    "ITE": "Specific three-phase lighting",
    "OCE": "Other specific circuits",
}
CATEGORY_CODE = {"General": "GENERAL", "Especial": "SPECIAL", "Específico": "SPECIFIC"}
COVERAGE = [
    {"code": "COVERED", "nameEs": "Cubierta", "nameEn": "Covered"},
    {"code": "SEMI_COVERED", "nameEs": "Semicubierta", "nameEn": "Semi-covered"},
    {"code": "NOT_COUNTED", "nameEs": "No computa", "nameEn": "Not counted"},
]


def num(v):
    """Empty cell -> None; numeric cell -> number (ints kept as ints)."""
    if v is None or v == "":
        return None
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return int(v) if float(v).is_integer() else float(v)
    raise ValueError(f"Expected a number, got {v!r}")


def txt(v):
    return None if v is None or str(v).strip() == "" else str(v).strip()


def main(xlsx_path, out_path):
    wb = load_workbook(xlsx_path, data_only=False)
    t = wb["Tablas"]
    c = wb["Carga"]

    def rows(first, last):
        return range(first, last + 1)

    circuit_types = []
    for r in rows(3, 13):
        code = txt(t[f"C{r}"].value)
        circuit_types.append({
            "code": code,
            "useEs": txt(t[f"A{r}"].value),
            "designationEs": txt(t[f"B{r}"].value),
            "designationEn": CIRCUIT_EN[code],
            "category": CATEGORY_CODE[txt(t[f"F{r}"].value)],
            "categoryEs": txt(t[f"F{r}"].value),
            "maxOutlets": num(t[f"D{r}"].value),
            "maxBreakerRating": num(t[f"E{r}"].value),
            "minSection": num(t[f"G{r}"].value),
            "maxVoltageDropPct": num(t[f"H{r}"].value),
            "vaPerOutlet": num(t[f"I{r}"].value),
            "outletFactor": num(t[f"J{r}"].value),
            "fixedDemandVA": num(t[f"K{r}"].value),
        })

    grades = []
    for i, r in enumerate(rows(19, 22), start=1):
        name = txt(t[f"A{r}"].value)
        grades.append({
            "index": i,
            "code": GRADE_CODE[name],
            "nameEs": name,
            "nameEn": GRADE_EN[name],
            "surfaceLabelEs": txt(t[f"B{r}"].value),
            "maxArea": num(t[f"C{r}"].value),
            "maxDemandVA": num(t[f"D{r}"].value),
            "simultaneityCoef": num(t[f"E{r}"].value),
            "minIUG": num(t[f"F{r}"].value),
            "minTUG": num(t[f"G{r}"].value),
            "minTUE": num(t[f"H{r}"].value),
            "minGeneralSpecial": num(t[f"I{r}"].value),
            "minTotal": num(t[f"J{r}"].value),
        })

    room_types = []
    for r in rows(27, 34):
        code = txt(t[f"C{r}"].value)
        room_types.append({
            "code": code,
            "nameEs": txt(t[f"A{r}"].value),
            "nameEn": ROOM_TYPE_EN[code],
            "includesEs": txt(t[f"B{r}"].value),
        })

    min_points = []
    for r in rows(39, 74):
        grade_es = txt(t[f"D{r}"].value)
        min_points.append({
            "code": txt(t[f"B{r}"].value),
            "grade": GRADE_CODE[grade_es],
            "roomEs": txt(t[f"C{r}"].value),
            "iugM2PerOutlet": num(t[f"E{r}"].value),
            "iugMPerOutlet": num(t[f"F{r}"].value),
            "iugFixed": num(t[f"G{r}"].value),
            "iugMin": num(t[f"H{r}"].value),
            "tugM2PerOutlet": num(t[f"I{r}"].value),
            "tugMPerOutlet": num(t[f"J{r}"].value),
            "tugMinLength": num(t[f"K{r}"].value),
            "tugFixed": num(t[f"L{r}"].value),
            "tugMin": num(t[f"M{r}"].value),
            "extraKitchenSockets": num(t[f"N{r}"].value),
            "tueFixed": num(t[f"O{r}"].value),
            "tueAreaThreshold": num(t[f"P{r}"].value),
            "iugTextEs": txt(t[f"Q{r}"].value),
            "tugTextEs": txt(t[f"R{r}"].value),
            "tueTextEs": txt(t[f"S{r}"].value),
        })

    conductors = [{
        "section": num(t[f"A{r}"].value),
        "iz2": num(t[f"B{r}"].value),
        "iz3": num(t[f"C{r}"].value),
        "voltageDrop": num(t[f"D{r}"].value),
    } for r in rows(80, 91)]

    temperature_factors = [{"temp": num(t[f"A{r}"].value), "factor": num(t[f"B{r}"].value)}
                           for r in rows(96, 106)]
    grouping_factors = [{"circuits": num(t[f"A{r}"].value), "factor": num(t[f"B{r}"].value)}
                        for r in rows(111, 113)]

    breaker_catalog = [{
        "rating": num(t[f"A{r}"].value),
        "brand": txt(t[f"B{r}"].value) or "",
        "origin": txt(t[f"C{r}"].value) or "",
        "model": txt(t[f"D{r}"].value) or "",
    } for r in rows(118, 129)]

    rcd_catalog = [{
        "rating": num(t[f"A{r}"].value),
        "brand": txt(t[f"B{r}"].value) or "",
        "origin": txt(t[f"C{r}"].value) or "",
        "model": txt(t[f"D{r}"].value) or "",
    } for r in rows(134, 138)]

    let_through = [{
        "breakingCapacity": num(t[f"A{r}"].value),
        "upTo16": {"B": num(t[f"B{r}"].value), "C": num(t[f"C{r}"].value)},
        "upTo32": {"B": num(t[f"D{r}"].value), "C": num(t[f"E{r}"].value)},
    } for r in rows(143, 146)]

    cable_catalog = [{
        "section": num(t[f"A{r}"].value),
        "brand": txt(t[f"B{r}"].value) or "",
        "origin": txt(t[f"C{r}"].value) or "",
    } for r in rows(152, 163)]

    coverage_es = {o["nameEs"]: o["code"] for o in COVERAGE}
    room_code_by_es = {rt["nameEs"]: rt["code"] for rt in room_types}
    sample_rooms = []
    for r in rows(32, 42):
        name, rtype = txt(c[f"A{r}"].value), txt(c[f"B{r}"].value)
        if not name and not rtype:
            continue
        sample_rooms.append({
            "name": name or "",
            "type": room_code_by_es.get(rtype),
            "coverage": coverage_es.get(txt(c[f"C{r}"].value)),
            "length": num(c[f"L{r}"].value),
            "width": num(c[f"M{r}"].value),
        })

    data = {
        "source": {
            "workbook": Path(xlsx_path).name,
            "standard": txt(t["A175"].value),
            "ranges": {
                "circuitTypes": "Tablas!A3:K13",
                "grades": "Tablas!A19:J22",
                "roomTypes": "Tablas!A27:C34",
                "minPoints": "Tablas!A39:S74",
                "conductors": "Tablas!A80:D91",
                "k": "Tablas!G80",
                "temperatureFactors": "Tablas!A96:B106",
                "groupingFactors": "Tablas!A111:B113",
                "breakerCatalog": "Tablas!A118:D129",
                "rcdCatalog": "Tablas!A134:D138",
                "letThroughEnergy": "Tablas!A143:E146",
                "cableCatalog": "Tablas!A152:C163",
                "parameters": "Tablas!C168:C173",
                "defaults": "Carga!C6:D11",
                "sampleRooms": "Carga!A32:M42",
            },
        },
        "circuitTypes": circuit_types,
        "grades": grades,
        "roomTypes": room_types,
        "coverageOptions": COVERAGE,
        "minPoints": min_points,
        "conductors": conductors,
        "k": num(t["G80"].value),
        "temperatureFactors": temperature_factors,
        "groupingFactors": grouping_factors,
        "breakerCatalog": breaker_catalog,
        "rcdCatalog": rcd_catalog,
        "letThroughEnergy": let_through,
        "cableCatalog": cable_catalog,
        "parameters": {
            "sectionalMaxVoltageDropPct": num(t["C168"].value),
            "sectionalMinSection": num(t["C169"].value),
            "minPESection": num(t["C170"].value),
            "minEarthingSection": num(t["C171"].value),
            "threePhaseRecommendedAboveVA": num(t["C172"].value),
            "threePhaseRecommendedAboveA": num(t["C173"].value),
        },
        "defaults": {
            "voltageSinglePhase": num(c["C6"].value),
            "voltageThreePhase": num(c["D6"].value),
            "ambientTemp": num(c["C7"].value),
            "applySimultaneity": txt(c["C8"].value) == "Sí",
            "forcedGrade": GRADE_CODE.get(txt(c["C9"].value)),
            "curve": txt(c["C10"].value),
            "iccMax": num(c["C11"].value),
        },
        "sampleRooms": sample_rooms,
    }
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    Path(out_path).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    here = Path(__file__).resolve().parent
    out = sys.argv[2] if len(sys.argv) > 2 else here.parent / "api" / "src" / "data" / "tables.json"
    main(sys.argv[1], out)
