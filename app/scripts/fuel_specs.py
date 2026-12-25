"""Run from app with the path to CarData-wiki-vehicles.csv."""
import csv, json, sys

rows = set()
models = set()
with open(sys.argv[1], encoding="utf-8-sig") as source:
    for row in csv.DictReader(source):
        make, model = row['make'].strip(), row['model'].strip().replace('Coup�','Coupé').replace('�','')
        if make and model and 'photos, engines' not in model.lower():
            name = model if model.upper().startswith(make.upper()+' ') else make+' '+model
            start = int(row['yearFrom'] or 0)
            end = int(row['yearTo'] or 0)
            if 'BMW 3 Series (E90)' == name and start == 2005:
                name, end = 'BMW 3 Series Sedan (E90)', 2008
            models.add((name,start,end))
        try:
            tank = float(row["fuelTankLitres"])
            average = float(row["fuelEconomyCombinedL100"])
            year = int(row["yearFrom"])
        except ValueError:
            continue
        if not (10 <= tank <= 200 and 0 < average <= 50 and 1900 <= year <= 2030):
            continue
        label = " ".join((row["make"] + " " + row["model"] + " " + row["variant"]).split())
        if not row["model"] or not row["make"]:
            continue
        rows.add((label, year, int(row["yearTo"] or 0), tank, average))
with open("src/screens/fuelSpecs.json", "w") as out:
    out.write("[\n"+",\n".join(json.dumps(row,ensure_ascii=False) for row in sorted(rows))+"\n]\n")
print(len(rows))

with open("src/garage/models.json", "w") as out:
    out.write("[\n"+",\n".join(json.dumps(row,ensure_ascii=False) for row in sorted(models))+"\n]\n")
print(len(models))
