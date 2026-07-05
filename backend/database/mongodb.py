from pymongo import MongoClient
from dotenv import load_dotenv
from config.settings import settings

import certifi
import os

load_dotenv()

MONGODB_URI = settings.MONGODB_URI
DATABASE_NAME = settings.DATABASE_NAME

client = MongoClient(
    MONGODB_URI,
    tls=True,
    tlsCAFile=certifi.where()
)

db = client[DATABASE_NAME]