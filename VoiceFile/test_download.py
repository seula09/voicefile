"""Offline file integrity, interrupted transfer, and resume tests."""
import hashlib,io,tempfile,urllib.request
from pathlib import Path
from unittest.mock import patch
import store_models as store

class Response(io.BytesIO):
    def __init__(self,data,start=0):
        super().__init__(data)
        self.status=206 if start else 200
        self.headers={'Content-Range':f'bytes {start}-{start+len(data)-1}/{start+len(data)}'}

with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    target=folder/'test.bin'
    raw=b'x'*304+b'file'
    meta={'size':len(raw),'sha':hashlib.sha256(raw).hexdigest()}
    attempts=[]
    def mock(req,**kwargs):
        attempts.append(req.get_header('Range'))
        if len(attempts)==1:
            return Response(raw[:200])
        return Response(raw[200:],200)
    with patch.object(urllib.request,'urlopen',mock),patch.object(store.time,'sleep'):
        store.transfer('https://example.invalid/test',target,meta,None)
    assert attempts==[None,'bytes=200-'] and store.valid(target,meta)
    target.write_bytes(b'y'*len(raw))
    assert not store.valid(target,meta)
    target.with_name('test.bin.part').write_bytes(raw[:18])
    with patch.object(urllib.request,'urlopen',return_value=Response(raw)):
        store.transfer('https://example.invalid/test',target,meta,None)
    assert store.valid(target,meta)
    with patch.object(store,'MODELS',folder),patch.object(store,'CAT',{'stt':{'test.bin':meta}}),patch.object(store,'REPOS',{'stt':('repo','rev')}),patch.object(urllib.request,'urlopen',side_effect=AssertionError):
        (folder/'stt').mkdir()
        target.replace(folder/'stt'/'test.bin')
        store.fetch_missing()
    print('Checkpoint resume, integrity, range fallback and offline reuse OK')
