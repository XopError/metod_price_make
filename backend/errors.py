class DomainError(Exception):
    def __init__(self,message,code='VALIDATION_ERROR',status=422,path=''):
        self.message,self.code,self.status,self.path=message,code,status,path
