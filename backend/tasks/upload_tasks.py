from celery_worker import celery
from celery.exceptions import SoftTimeLimitExceeded

from services.document_loader import load_document

from services.vector_store import create_vector

from services.bot_service import (
    create_knowledge_files
)

from services.job_service import (update_upload_job)

import os
import uuid

from utils.logger import logger


@celery.task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_kwargs={"max_retries":1},
    soft_time_limit=600,
    time_limit=660
)
def process_upload_task(
    self,
    file_path,
    file_name,
    bot_id,
    job_id
):

    try:

        logger.info(
            f"Upload task started | "
            f"job_id={job_id} "
            f"bot_id={bot_id}"
        )

        # Load + chunk document
        documents = load_document(
            file_path
        )
        logger.info(
            f"Document loaded | "
            f"chunks={len(documents)}"
        )

        # Stable file id so vectors + metadata refer to the same file.
        file_id = str(uuid.uuid4())

        logger.info(
            f"Creating vectors | "
            f"chunks={len(documents)}"
        )

        # Create Pinecone vectors first (batched upsert).
        create_vector(
            chunks=documents,
            bot_id=bot_id,
            file_id=file_id,
            file_name=file_name
        )

        # Write MongoDB metadata only after vectors succeed (avoids duplicate rows on retry).
        create_knowledge_files(
            bot_id=bot_id,
            file_name=file_name,
            file_type=file_name.split(".")[-1],
            chunks_count=len(documents),
            file_id=file_id
        )

        update_upload_job(job_id,"completed")

        # Cleanup source file only on success.
        if os.path.exists(file_path):
            os.remove(file_path)

        return {
            "success": True
        }

    except SoftTimeLimitExceeded:

        logger.error(
            f"Upload timed out | job_id={job_id}"
        )
        update_upload_job(
            job_id,
            "failed",
            "Processing timed out (10 minute limit)"
        )
        # Do not re-raise: end the job instead of retrying.
        return {"success": False}

    except Exception as e:

        if self.request.retries >= self.max_retries:

            logger.error(
                f"Upload failed | "
                f"job_id={job_id} "
                f"error={str(e)}"
            )
            update_upload_job(
                job_id,
                "failed",
                str(e)
            )
            # Keep the source file so the job can be retried.

        raise e