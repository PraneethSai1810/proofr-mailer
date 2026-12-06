import sys, pathlib
sys.path.append(str(pathlib.Path(__file__).resolve().parents[1]))
import pandas as pd
from app.db import db

DATA = pathlib.Path(__file__).resolve().parents[1] / "data"

def load(name):
    df = pd.read_csv(DATA / name).fillna("unknown")
    df = df.astype(object).where(df.ne("unknown"), None)  # "unknown" -> null
    return df.to_dict("records")

for col, file, key in [("companies", "companies.csv", "company_id"),
                       ("people", "people.csv", "person_id")]:
    db[col].delete_many({})
    db[col].insert_many(load(file))
    db[col].create_index(key, unique=True)
    print(col, db[col].count_documents({}))

db.people.create_index("company_id")