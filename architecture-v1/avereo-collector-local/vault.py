"""Identifiants d'un site dans le coffre de Windows (Gestionnaire d'identification).

Windows les chiffre et les lie à la session de l'utilisateur. Rien n'est écrit dans un fichier de l'outil.
"""
import ctypes
import json
import os
from ctypes import wintypes

GENERIC = 1          # CRED_TYPE_GENERIC
THIS_COMPUTER = 2    # CRED_PERSIST_LOCAL_MACHINE : ce poste seulement, sans itinérance
NOT_FOUND = 1168     # ERROR_NOT_FOUND
MAX_BLOB = 2560
DWORD = ctypes.c_uint32


class _Credential(ctypes.Structure):
    _fields_ = [
        ('Flags', DWORD), ('Type', DWORD), ('TargetName', wintypes.LPWSTR),
        ('Comment', wintypes.LPWSTR), ('LastWritten', DWORD * 2), ('CredentialBlobSize', DWORD),
        ('CredentialBlob', ctypes.POINTER(ctypes.c_ubyte)), ('Persist', DWORD),
        ('AttributeCount', DWORD), ('Attributes', ctypes.c_void_p), ('TargetAlias', wintypes.LPWSTR),
        ('UserName', wintypes.LPWSTR),
    ]


def available():
    return os.name == 'nt'


def _target(code):
    return f'AVEREO-Collector/{code}'


def _api():
    api = ctypes.WinDLL('advapi32', use_last_error=True)
    pointer = ctypes.POINTER(_Credential)
    api.CredWriteW.argtypes, api.CredWriteW.restype = [pointer, wintypes.DWORD], wintypes.BOOL
    api.CredReadW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, ctypes.POINTER(pointer)]
    api.CredReadW.restype = wintypes.BOOL
    api.CredDeleteW.argtypes, api.CredDeleteW.restype = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD], wintypes.BOOL
    api.CredFree.argtypes, api.CredFree.restype = [ctypes.c_void_p], None
    return api


def save(code, email, password, names):
    blob = json.dumps({'password': password, 'names': names}, ensure_ascii=False).encode('utf-8')
    if len(blob) > MAX_BLOB:
        raise OSError('informations trop longues pour le coffre de Windows')
    buffer = (ctypes.c_ubyte * len(blob)).from_buffer_copy(blob)
    credential = _Credential(Type=GENERIC, TargetName=_target(code), Comment='AVEREO Collector',
                             CredentialBlobSize=len(blob),
                             CredentialBlob=ctypes.cast(buffer, ctypes.POINTER(ctypes.c_ubyte)),
                             Persist=THIS_COMPUTER, UserName=email)
    if not _api().CredWriteW(ctypes.byref(credential), 0):
        raise ctypes.WinError(ctypes.get_last_error())


def load(code):
    """(e-mail, mot de passe, noms à masquer), ou None si rien n'est enregistré."""
    api, found = _api(), ctypes.POINTER(_Credential)()
    if not api.CredReadW(_target(code), GENERIC, 0, ctypes.byref(found)):
        error = ctypes.get_last_error()
        if error == NOT_FOUND:
            return None
        raise ctypes.WinError(error)
    try:
        credential = found.contents
        data = json.loads(ctypes.string_at(credential.CredentialBlob, credential.CredentialBlobSize).decode('utf-8'))
        return credential.UserName, data['password'], data['names']
    finally:
        api.CredFree(found)


def forget(code):
    """Efface les identifiants ; renvoie False s'il n'y en avait pas."""
    if _api().CredDeleteW(_target(code), GENERIC, 0):
        return True
    error = ctypes.get_last_error()
    if error == NOT_FOUND:
        return False
    raise ctypes.WinError(error)
