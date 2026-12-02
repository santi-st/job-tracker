# Postgres `integer` is 32 bits. A bigger number reaches the database and fails there as a
# 500, so the schemas reject it first, as any other invalid input (422).
MAX_DB_INT = 2**31 - 1
