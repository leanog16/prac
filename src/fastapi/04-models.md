---
id: fastapi-models
title: Request bodies & Pydantic models
summary: Declaring JSON bodies with Pydantic models, Field constraints, optional and default fields, nested models, response_model to shape and filter output, and separate input/output schemas.
minutes: 35
---
> [!project] Taskboard, step 5: creating tasks
> Until now tasks were hard-coded dicts. This step introduces Pydantic **models**: one describing what clients send (`TaskCreate`), one describing what the API returns (`TaskOut`), and `POST /tasks` to create tasks.

## A model is a schema

Subclass `BaseModel` and annotate fields. A parameter typed as a model is read from the **JSON body**:

```python
from pydantic import BaseModel

class ItemCreate(BaseModel):
    name: str
    price: float
    in_stock: bool = True
    tags: list[str] = []
    description: str | None = None


@app.post("/items", status_code=201)
def create_item(item: ItemCreate):
    return item
```

FastAPI will:

1. read the body as JSON,
2. validate it against the model (types, required fields, constraints),
3. give your function a typed `ItemCreate` object (`item.name`, `item.price`),
4. on failure, respond **422** with errors pointing at `["body", "price"]` etc.

| Field declaration | Meaning |
|---|---|
| `name: str` | required |
| `in_stock: bool = True` | optional with default |
| `description: str \| None = None` | optional, may be null |
| `tags: list[str] = []` | list (Pydantic copies mutable defaults safely) |

Pydantic converts compatible input in its default ("lax") mode: `"9.99"` becomes `9.99` for a `float`, `"true"` becomes `True` for a `bool`. Incompatible input (`"cheap"` for a float) fails.

## Field constraints

```python
from pydantic import BaseModel, Field, EmailStr

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=20, pattern=r"^[a-z0-9_]+$")
    email: EmailStr                       # needs the email-validator package
    age: int = Field(ge=13, le=120)
    password: str = Field(min_length=8)
```

## Nested models

```python
class Address(BaseModel):
    street: str
    city: str
    zip: str

class Customer(BaseModel):
    name: str
    address: Address              # nested object
    phones: list[str] = []
```

The body is then `{"name": "...", "address": {"street": "...", "city": "...", "zip": "..."}}`.

## Shaping the output: response_model

Declaring the **response model** (via `response_model=` or the return annotation) does three things: documents the output in /docs, **filters** whatever you return down to the model's fields, and **validates** it. If your code returns data that doesn't fit the model (a required field missing, a wrong type), that's a bug on the server, so the client gets **500 Internal Server Error**, not a 422. Filtering is how you avoid leaking data:

```python
class UserOut(BaseModel):
    id: int
    username: str
    email: str


@app.post("/users", response_model=UserOut, status_code=201)
def create_user(user: UserCreate):
    saved = {"id": 1, **user.model_dump()}   # contains the password!
    return saved                              # but only id, username, email are sent
```

> [!exam] Separate input and output models
> The classic pattern is `XCreate` (what clients send), `XUpdate` (all fields optional, for PATCH) and `XOut`/`XRead` (what clients get back, with `id` and without secrets).

## Useful model methods

| Method | Does |
|---|---|
| `item.model_dump()` | → dict |
| `item.model_dump(exclude_unset=True)` | only fields the client actually sent (perfect for PATCH) |
| `item.model_dump_json()` | → JSON string |
| `Item.model_validate(data)` | build and validate from a dict |
| `item.model_copy(update={...})` | copy with changes |

## Body + path + query together

FastAPI figures out where each parameter comes from:

```python
@app.put("/items/{item_id}")
def update_item(item_id: int, item: ItemCreate, notify: bool = False):
    ...
```

- `item_id` appears in the path → **path**
- `item` is a Pydantic model → **body**
- `notify` is a simple type not in the path → **query**

## Worked example: why two models?

What a client **sends** and what the server **returns** are different:

| Field | Client sends? | Server returns? | Why |
|---|---|---|---|
| `title`, `description`, `priority` | yes | yes | user-provided |
| `id` | **no** | yes | the server assigns it |
| `status` | no (always starts `todo`) | yes | business rule |
| `created_at` | no | yes | server clock |
| `owner_password_hash` (later) | no | **never** | secret |

So you write separate models, often sharing a base:

```python
from datetime import datetime
from pydantic import BaseModel, Field


class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = ""
    priority: int = Field(default=3, ge=1, le=5)


class TaskCreate(TaskBase):
    pass                                  # exactly what a client may send


class TaskOut(TaskBase):
    id: int
    status: Status
    created_at: datetime
```

```python
@app.post("/tasks", response_model=TaskOut, status_code=201)
def create_task(data: TaskCreate):
    task = {"id": next_id(), "status": "todo", "created_at": datetime.now(timezone.utc), **data.model_dump()}
    TASKS[task["id"]] = task
    return task
```

- A parameter typed as a Pydantic model is read from the **JSON body** and validated: a missing `title` or `priority: 9` gets a detailed 422.
- `response_model=TaskOut` **filters** the output: even if the dict had extra internal fields, only `TaskOut`'s fields are sent.
- `**data.model_dump()` unpacks the validated fields into the new dict.

> [!plain] In plain English
> A Pydantic model is a class that says "valid data looks like this". FastAPI uses it to check incoming JSON, to shape outgoing JSON, and to document both in `/docs`.

> [!whynot] Why not accept and return a plain `dict`?
> A `dict` parameter accepts anything: missing fields, wrong types and extra keys all reach your code, and you validate by hand (or not at all). Returning a dict means any field you add internally (a password hash, an internal flag) leaks out. Pydantic models declare the contract once: input is validated with precise 422 errors, output is filtered through `response_model`, and the OpenAPI docs show clients exactly what to send and expect. Separate input and output models (`TaskCreate`, `TaskOut`) are what keep server-set fields like `id` out of client hands.

> [!deep] pydantic-core: validation in Rust
> Pydantic v2 compiles each model into a validation schema executed by **pydantic-core**, written in Rust, which is why v2 is roughly 5 to 50 times faster than v1. Validation runs in **lax** mode by default: it converts compatible input (`"5"` to `5`, `"true"` to `True`, an ISO string to a `datetime`), which suits JSON from forms and query strings. **Strict** mode (`strict=True` per field or model) accepts only exact types. Serialization (`model_dump`, `model_dump_json`) also runs in Rust, and FastAPI uses the same machinery to filter responses through `response_model`.

## Common mistakes

> [!mistake] One model for everything
> Reusing the response model as input lets clients set `id` or `status` themselves (a "mass assignment" bug). Keep create, update and output models separate.

> [!mistake] Mutable defaults
> `tags: list[str] = []` is safe in Pydantic (it copies defaults), but the same line in a plain Python function signature isn't. Don't carry the habit over to ordinary functions.

:::quiz
q: A route parameter typed with a Pydantic model is read from…
- the query string
- the path
+ the JSON request body
- a header
why: Models (and other complex types) are body parameters by default.
:::

:::quiz
q: The model has `price: float`. The client sends `"price": "abc"`. The response is…
- 200 with price 0
- 400
+ 422 with loc ["body", "price"]
- 500
why: Validation errors on the body are 422 and point at the failing field.
:::

:::quiz
q: What's the main point of a separate `UserOut` response model?
+ To control exactly which fields are returned (e.g. never the password)
- To make requests faster
- It's required for POST routes
- To validate the request body
why: response_model filters the returned data to the declared fields.
:::

:::quiz
q: For a PATCH endpoint, which call gives only the fields the client sent?
- model_dump()
+ model_dump(exclude_unset=True)
- model_dump_json()
- dict(model)
why: exclude_unset drops fields that kept their default because the client didn't send them.
:::

:::exercise
id: fm-model
level: 1
title: Define a model
mode: code
lang: python
file: main.py
---
Define a Pydantic model `Book` with fields `title: str`, `author: str`, `pages: int`, and an optional `isbn` (string or `None`, default `None`).
---starter
from pydantic import BaseModel
---rule
class\s+Book\s*\(\s*BaseModel\s*\)\s*:
`class Book(BaseModel):`
---rule
^\s+title\s*:\s*str\s*$
`title: str`
---rule
^\s+author\s*:\s*str\s*$
`author: str`
---rule
^\s+pages\s*:\s*int\s*$
`pages: int`
---rule
^\s+isbn\s*:\s*(str\s*\|\s*None|Optional\[str\])\s*=\s*None
`isbn: str | None = None`
---solution
from pydantic import BaseModel


class Book(BaseModel):
    title: str
    author: str
    pages: int
    isbn: str | None = None
:::

:::exercise
id: fm-post-body
level: 2
title: Accept a body
mode: code
lang: python
file: main.py
---
Add `POST /books` with status **201** that accepts a `Book` body named `book` and returns it.
---starter
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


class Book(BaseModel):
    title: str
    author: str
    pages: int
---rule
@app\.post\(\s*["']/books["'][^)]*status_code\s*=\s*(201|status\.HTTP_201_CREATED)
`@app.post("/books", status_code=201)`
---rule
def\s+\w+\(\s*book\s*:\s*Book\s*\)
The handler takes `book: Book`
---rule
return\s+book\b
It returns the book
---solution
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


class Book(BaseModel):
    title: str
    author: str
    pages: int


@app.post("/books", status_code=201)
def create_book(book: Book):
    return book
:::

:::exercise
id: fm-constraints
level: 2
title: Add constraints
mode: code
lang: python
file: models.py
---
Write a model `SignupRequest` with `username: str` of length 3 to 20, `age: int` that must be at least 13, and `password: str` of at least 8 characters, all using `Field(...)`.
---starter
from pydantic import BaseModel, Field
---rule
class\s+SignupRequest\s*\(\s*BaseModel\s*\)
`class SignupRequest(BaseModel):`
---rule
username\s*:\s*str\s*=\s*Field\((?=[^)]*min_length\s*=\s*3)(?=[^)]*max_length\s*=\s*20)
`username` with `min_length=3` and `max_length=20`
---rule
age\s*:\s*int\s*=\s*Field\([^)]*ge\s*=\s*13
`age` with `ge=13`
---rule
password\s*:\s*str\s*=\s*Field\([^)]*min_length\s*=\s*8
`password` with `min_length=8`
---solution
from pydantic import BaseModel, Field


class SignupRequest(BaseModel):
    username: str = Field(min_length=3, max_length=20)
    age: int = Field(ge=13)
    password: str = Field(min_length=8)
:::

:::exercise
id: fm-response-model
level: 3
title: Never return the password
mode: code
lang: python
file: main.py
---
`create_user` returns a dict that includes the password. Define `UserOut` (fields `id: int`, `username: str`) and use it as the route's `response_model` so the password is never sent.
---starter
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


class UserCreate(BaseModel):
    username: str
    password: str


@app.post("/users", status_code=201)
def create_user(user: UserCreate):
    return {"id": 1, **user.model_dump()}
---rule
class\s+UserOut\s*\(\s*BaseModel\s*\)\s*:[\s\S]*?\bid\s*:\s*int[\s\S]*?username\s*:\s*str
`class UserOut(BaseModel)` with `id: int` and `username: str`
---rule
!class\s+UserOut[^:]*:\s*\n(?:\s+\w+\s*:[^\n]*\n)*?\s+password\s*:
`UserOut` must **not** have a `password` field
---rule
@app\.post\([^)]*response_model\s*=\s*UserOut|def\s+create_user\([^)]*\)\s*->\s*UserOut
The route declares `response_model=UserOut` (or returns `-> UserOut`)
---solution
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


class UserCreate(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    username: str


@app.post("/users", response_model=UserOut, status_code=201)
def create_user(user: UserCreate):
    return {"id": 1, **user.model_dump()}
:::

:::exercise
id: fm-nested
level: 3
title: Nested models
mode: code
lang: python
file: models.py
---
Define `LineItem` (`sku: str`, `quantity: int` that must be ≥ 1 via `Field`) and `Order` (`customer_id: int`, `items: list[LineItem]`, `note: str | None = None`).
---starter
from pydantic import BaseModel, Field
---rule
class\s+LineItem\s*\(\s*BaseModel\s*\)
`class LineItem(BaseModel)`
---rule
quantity\s*:\s*int\s*=\s*Field\([^)]*ge\s*=\s*1
`quantity: int = Field(ge=1)`
---rule
class\s+Order\s*\(\s*BaseModel\s*\)
`class Order(BaseModel)`
---rule
items\s*:\s*(list|List)\[\s*LineItem\s*\]
`items: list[LineItem]`
---rule
note\s*:\s*(str\s*\|\s*None|Optional\[str\])\s*=\s*None
`note: str | None = None`
---solution
from pydantic import BaseModel, Field


class LineItem(BaseModel):
    sku: str
    quantity: int = Field(ge=1)


class Order(BaseModel):
    customer_id: int
    items: list[LineItem]
    note: str | None = None
:::

:::exercise
id: fm-patch
level: 4
title: A real PATCH
mode: code
lang: python
file: main.py
---
Implement `PATCH /items/{item_id}` that applies only the fields the client sent: define `ItemUpdate` with **all-optional** `name: str | None = None` and `price: float | None = None`, read the stored item from `items[item_id]`, update it with `update.model_dump(exclude_unset=True)`, store it back and return it.
---starter
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()

items = {1: {"name": "Widget", "price": 9.99}}
---rule
class\s+ItemUpdate\s*\(\s*BaseModel\s*\)
`class ItemUpdate(BaseModel)`
---rule
name\s*:\s*(str\s*\|\s*None|Optional\[str\])\s*=\s*None
`name: str | None = None`
---rule
price\s*:\s*(float\s*\|\s*None|Optional\[float\])\s*=\s*None
`price: float | None = None`
---rule
@app\.patch\(\s*["']/items/\{item_id\}["']
`@app.patch("/items/{item_id}")`
---rule
model_dump\(\s*exclude_unset\s*=\s*True\s*\)
Use `model_dump(exclude_unset=True)`
---rule
items\[\s*item_id\s*\]\s*=|items\[\s*item_id\s*\]\.update\(
Store the updated item back in `items[item_id]`
---solution
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()

items = {1: {"name": "Widget", "price": 9.99}}


class ItemUpdate(BaseModel):
    name: str | None = None
    price: float | None = None


@app.patch("/items/{item_id}")
def update_item(item_id: int, update: ItemUpdate):
    stored = items[item_id]
    stored.update(update.model_dump(exclude_unset=True))
    items[item_id] = stored
    return stored
:::

:::exercise
id: fm-predict-filter
level: 2
title: Predict: response filtering
mode: answer
---
```python
class Out(BaseModel):
    id: int
    name: str

@app.get("/me", response_model=Out)
def me():
    return {"id": 7, "name": "Ada", "role": "admin", "token": "s3cret"}
```

What JSON does `GET /me` return?
---answer
{"id": 7, "name": "Ada"}
---solution
{"id": 7, "name": "Ada"}
:::

:::exercise
id: fm-predict-default
level: 2
title: Predict: defaults fill in
mode: answer
---
```python
class Task(BaseModel):
    title: str
    done: bool = False
    tags: list[str] = []

@app.post("/tasks")
def add(task: Task):
    return task
```

A client POSTs `{"title": "write tests"}`. What JSON comes back?
---answer
{"title": "write tests", "done": false, "tags": []}
---solution
{"title": "write tests", "done": false, "tags": []}
:::

:::exercise
id: fm-predict-coerce
level: 3
title: Predict: lax conversion
mode: answer
---
```python
class Task(BaseModel):
    title: str
    done: bool = False
    tags: list[str] = []

@app.post("/tasks")
def add(task: Task):
    return task
```

The client sends `{"title": "deploy", "done": "true"}` (note the **string** `"true"`). What JSON comes back?
---answer
{"title": "deploy", "done": true, "tags": []}
---solution
{"title": "deploy", "done": true, "tags": []}
:::

:::exercise
id: fm-predict-loc
level: 3
title: Predict: where it failed
mode: answer
---
```python
class Item(BaseModel):
    name: str
    price: float

@app.post("/items")
def create(item: Item): ...
```

The client sends `{"name": "Bolt"}`. Write the `loc` of the validation error as JSON.
---answer
["body", "price"]
---solution
["body", "price"]
:::

:::exercise
id: proj-fa-04-models
level: 2
title: "Project 5: TaskCreate and TaskOut"
mode: code
lang: python
file: models.py
path: app/models.py
---
Write `TaskBase` with `title: str = Field(min_length=1, max_length=120)`, `description: str = ""` and `priority: int = Field(default=3, ge=1, le=5)`. Then `TaskCreate(TaskBase)` with no extra fields (`pass`), and `TaskOut(TaskBase)` adding `id: int` and `status: str`.
---starter
from pydantic import BaseModel, Field
---rule
class\s+TaskBase\(\s*BaseModel\s*\)\s*:
`class TaskBase(BaseModel)`
---rule
title\s*:\s*str\s*=\s*Field\((?=[^)]*min_length\s*=\s*1)(?=[^)]*max_length\s*=\s*120)
`title` with length limits
---rule
description\s*:\s*str\s*=\s*["']["']
`description: str = ""`
---rule
priority\s*:\s*int\s*=\s*Field\((?=[^)]*default\s*=\s*3)(?=[^)]*ge\s*=\s*1)(?=[^)]*le\s*=\s*5)
`priority` 1–5, default 3
---rule
class\s+TaskCreate\(\s*TaskBase\s*\)\s*:\s*\n\s+pass
`class TaskCreate(TaskBase): pass`
---rule
class\s+TaskOut\(\s*TaskBase\s*\)\s*:[\s\S]*id\s*:\s*int[\s\S]*status\s*:\s*str|class\s+TaskOut\(\s*TaskBase\s*\)\s*:[\s\S]*status\s*:\s*str[\s\S]*id\s*:\s*int
`TaskOut` adds `id` and `status`
---solution
from pydantic import BaseModel, Field


class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = ""
    priority: int = Field(default=3, ge=1, le=5)


class TaskCreate(TaskBase):
    pass


class TaskOut(TaskBase):
    id: int
    status: str
:::

:::exercise
id: proj-fa-04-create
level: 3
title: "Project 5b: POST /tasks"
mode: code
lang: python
file: main.py
path: app/main.py
---
Write `POST /tasks` with `response_model=TaskOut` and `status_code=201`. It takes `data: TaskCreate`, builds `task = {"id": len(TASKS) + 1, "status": "todo", **data.model_dump()}`, appends it to `TASKS`, and returns it.
---starter
from fastapi import FastAPI

from models import TaskCreate, TaskOut

app = FastAPI(title="Taskboard", version="0.1.0")
TASKS: list[dict] = []
---rule
@app\.post\(\s*["']/tasks["'](?=[^)]*response_model\s*=\s*TaskOut)(?=[^)]*status_code\s*=\s*(201|status\.HTTP_201_CREATED))
`@app.post("/tasks", response_model=TaskOut, status_code=201)`
---rule
def\s+\w+\(\s*data\s*:\s*TaskCreate\s*\)
Takes `data: TaskCreate`
---rule
["']id["']\s*:\s*len\(\s*TASKS\s*\)\s*\+\s*1
`"id": len(TASKS) + 1`
---rule
["']status["']\s*:\s*["']todo["']
New tasks start as `todo`
---rule
\*\*\s*data\.model_dump\(\s*\)
`**data.model_dump()`
---rule
TASKS\.append\(\s*task\s*\)
Store it
---rule
return\s+task
Return it
---solution
from fastapi import FastAPI

from models import TaskCreate, TaskOut

app = FastAPI(title="Taskboard", version="0.1.0")
TASKS: list[dict] = []


@app.post("/tasks", response_model=TaskOut, status_code=201)
def create_task(data: TaskCreate):
    task = {"id": len(TASKS) + 1, "status": "todo", **data.model_dump()}
    TASKS.append(task)
    return task
:::

:::exercise
id: proj-fa-04-predict
level: 2
title: "Project 5c: predict the validation"
mode: answer
---
Taskboard's models (from the previous step) are:

```python
class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = ""
    priority: int = Field(default=3, ge=1, le=5)

class TaskCreate(TaskBase):
    pass
```

`POST /tasks` takes a `TaskCreate` body. A client sends `{"title": "Ship it", "priority": 9}`. What status code comes back?
---answer
422
---solution
422
:::

:::reading
- [Request body](https://fastapi.tiangolo.com/tutorial/body/) and [response model](https://fastapi.tiangolo.com/tutorial/response-model/) in the FastAPI tutorial.
- [Pydantic models](https://docs.pydantic.dev/latest/concepts/models/) and [fields](https://docs.pydantic.dev/latest/concepts/fields/) in the Pydantic docs.
:::
