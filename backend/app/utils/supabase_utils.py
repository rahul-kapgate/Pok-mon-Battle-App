from fastapi import HTTPException


def unwrap(resp):
    """
    supabase-py returns an object with .data and optionally .error.
    Convert Supabase errors into HTTPException.
    """
    err = getattr(resp, "error", None)
    if err:
        raise HTTPException(status_code=400, detail=str(err))
    return resp.data
