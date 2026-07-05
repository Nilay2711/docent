import os

from langchain_community.document_loaders import (
    PyPDFLoader,
    TextLoader,
    Docx2txtLoader
)

from langchain_text_splitters import RecursiveCharacterTextSplitter

splitter = RecursiveCharacterTextSplitter(
    chunk_size = 1000,
    chunk_overlap = 200
)

def load_document(file_path):
    extension = os.path.splitext(file_path)[1].lower()
    
    if extension == ".pdf":
        loader = PyPDFLoader(file_path)
    elif extension == '.txt':
        loader = TextLoader(file_path,encoding = 'UTF-8')
    elif extension == '.docx':
        loader = Docx2txtLoader(file_path)
    else:
        raise ValueError(
            f"Unsupported file type : {extension}"
        )

    documents = loader.load()

    chunks = splitter.split_documents(documents)

    return chunks