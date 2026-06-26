"""初始化数据库脚本"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database import init_db, engine
from models.db_models import Base

if __name__ == "__main__":
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully!")
