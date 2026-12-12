# Rehab AI

Платформа дистанційної реабілітації. Лікар призначає пацієнту вправи, пацієнт виконує їх
вдома й записує відео, а AI порівнює рух з еталоном лікаря та повертає оцінку від 0 до 10
зі списком помилок. Лікар бачить історію виконання, біль і регулярність занять та відповідає
на запитання пацієнтів.

Стек: React-фронтенд, FastAPI backend, PostgreSQL, Redis, Celery та S3-сумісне сховище.
Усе запускається однією командою через Docker Compose.

- [Швидкий старт](#швидкий-старт)
- [Розгортання в AWS](#розгортання-в-aws)
- [Ролі й авторизація](#ролі-й-авторизація)
- [Тарифи для лікарів](#тарифи-для-лікарів)
- [Що входить до стеку](#що-входить-до-стеку)
- [Налаштування](#налаштування)
- [Тести й перевірки](#тести-й-перевірки)
- [Безпека](#безпека)
- [Розробка без Docker](#розробка-без-docker)

## Швидкий старт

```bash
cp .env.example .env
```

У Windows також можна виконати `copy .env.example .env`.

Відео в git не зберігаються. Щоб демо-вправа мала еталонне відео, до першого запуску покладіть
MP4, MOV або WebM у `backend/tests/data/reference.mp4` або вкажіть свою папку й файл у
`DEMO_VIDEO_DIR` і `DEMO_VIDEO_FILE`. Без файла стек теж запуститься, а відео можна завантажити
пізніше в кабінеті демо-лікаря.

Запустіть стек із кореня репозиторію.

```bash
docker compose up --build --wait
```

| Сервіс | Адреса |
| --- | --- |
| Вебзастосунок | http://localhost:3000 |
| API та Swagger UI | http://localhost:8001/docs |
| PostgreSQL | `localhost:5433` |
| Redis | `localhost:6380` |
| S3-сховище відео (RustFS) | `localhost:9000` |
| Листи (Mailpit) | http://localhost:8025 |

Якщо запуск зупинився з помилкою `ports are not available`, порт уже зайнятий іншою програмою.
Найчастіше це `5433`: його займає друга версія PostgreSQL, встановлена на комп'ютері. Змініть у
`.env` відповідний порт, наприклад `POSTGRES_PORT=5434`, і запустіть ще раз.

Якщо база порожня, `SEED_DEMO_DATA=true` і `DEMO_VIDEO_FILE` заповнено, бекенд копіює
локальний файл у S3 та створює лікаря, пацієнта, демо-вправу й призначення на сьогодні. Увійдіть на
`http://localhost:3000/login` з `DEMO_DOCTOR_EMAIL` або `DEMO_PATIENT_EMAIL` і паролем
`DEMO_PASSWORD` із `.env`; їхню пошту вже підтверджено. З порожнім `DEMO_VIDEO_FILE` стек
запускається без демо. Наявну базу seed не чіпає.

Усі листи (підтвердження пошти, відновлення пароля) локально потрапляють у Mailpit, а не на
справжню пошту: відкрийте http://localhost:8025 і натисніть посилання в листі. На staging у
AWS листи пишуться в лог контейнера, у production — надсилаються через SES (див.
[«Розгортання в AWS»](#розгортання-в-aws)).

Листи з посиланням обмежені: на одну адресу не частіше ніж раз на хвилину й не більше 5 на годину,
з однієї IP-адреси не більше 20 на годину.

Перевірити стан контейнерів:

```bash
docker compose ps
```

Зупинити стек:

```bash
docker compose down
```

### Чистий перезапуск

Команда видаляє локальні дані PostgreSQL, Redis і сховища відео та запускає стек заново.
Потрібен Python 3.

```bash
python scripts/reset-local.py
```

## Розгортання в AWS

Кожне середовище — `staging` і `production` — це окремий EC2-хост, описаний у Terraform.
Caddy на хості термінує TLS (Let's Encrypt) і віддає фронтенд та API з одного домену, тому
refresh-cookie працює з `SameSite=Strict`. PostgreSQL і Redis залишаються контейнерами на
тому ж хості, а назовні використовуються S3 (відео), SES (пошта), ECR (образи), SSM
(конфігурація й команди) та CloudWatch (логи). Довгоживучих AWS-ключів у GitHub немає:
workflow отримує тимчасові права через OIDC.

```
Internet ── 80/443 ──▶ Caddy ─┬─▶ frontend (nginx, SPA)
                             └─▶ backend (FastAPI) ─┬─▶ PostgreSQL
                                                    ├─▶ Redis
                                                    └─▶ Celery worker
                                backend/worker ────▶ S3 (відео)
                                backend ───────────▶ SES (листи)
```

### Передумови

- AWS CLI v2 з правами створювати IAM, S3, EC2, ECR, Route 53, SES, SSM, CloudWatch і DLM;
- Terraform >= 1.9;
- домен: або існуюча зона Route 53, або безкоштовний субдомен
  [DuckDNS](https://www.duckdns.org) (див. [«Варіант без власного домену»](#варіант-без-власного-домену-duckdns));
- доступ до SES: на staging листи не надсилаються, для production потрібно підтвердити
  домен і вийти з sandbox, інакше SES приймає листи лише на перевірені адреси.

### 1. Bootstrap: state, GitHub OIDC і ECR

```bash
cd infra/bootstrap
cp terraform.tfvars.example terraform.tfvars
# Вкажіть github_owner і github_repo
terraform init
terraform apply
terraform output
```

Bootstrap створює S3-бакет для Terraform state, DynamoDB-таблицю блокувань, GitHub OIDC
provider, ролі для збірки образів і два ECR-репозиторії. Його власний state лишається
локальним (`infra/bootstrap/terraform.tfstate`, ігнорується Git) — збережіть його в
надійному місці.

### 2. Середовище staging або production

```bash
cd infra/envs/staging          # так само для infra/envs/production
cp terraform.tfvars.example terraform.tfvars
cp backend.hcl.example backend.hcl
# У backend.hcl впишіть state_bucket і lock_table з bootstrap, у terraform.tfvars —
# домен, зону Route 53 (або порожню, якщо DNS в іншому місці), acme_email, GitHub і
# ARN OIDC provider.
terraform init -backend-config=backend.hcl
terraform apply
```

Terraform створить EC2-хост (Ubuntu 24.04), Elastic IP, A-запис у Route 53 (якщо зона
вказана), S3-бакети для відео й артефактів, IAM-роль хоста, SSM-параметри, CloudWatch-лог-групу
й алерти. У production додається окремий EBS-том для даних із політикою щоденних снапшотів; у
staging база живе на кореневому томі. Перший запуск cloud-init встановлює Docker, AWS CLI й
SSM-агент; це займає кілька хвилин.

Повторіть у `infra/envs/production` зі своїми доменом і `terraform.tfvars`.

### Варіант без власного домену (DuckDNS)

Якщо купувати домен не хочете, використовуйте безкоштовний субдомен DuckDNS. Він є в Public
Suffix List, тому Let's Encrypt видає на нього звичайний сертифікат.

1. Увійдіть на [duckdns.org](https://www.duckdns.org) і створіть субдомен, наприклад
   `rehab-ai-staging` → `rehab-ai-staging.duckdns.org`.
2. У `terraform.tfvars`:
   ```hcl
   domain            = "rehab-ai-staging.duckdns.org"
   route53_zone_name = ""
   ```
3. Після `terraform apply` візьміть Elastic IP і впишіть його в DuckDNS:
   ```bash
   terraform output -raw public_ip
   ```
4. Тільки після цього запускайте перший деплой — Caddy отримає сертифікат, коли імʼя вже
   вказує на хост.

Обмеження: DuckDNS вміє лише A-запис. Для production-SES потрібні TXT/CNAME, тому з DuckDNS
лишайте `manage_ses_domain = false` (листи через лог або зовнішній SMTP).

### 3. Секрети

Terraform не зберігає секретів. Пароль PostgreSQL, `SECRET_KEY` і SMTP-пароль
записуються в SSM Parameter Store як `SecureString`:

```bash
AWS_REGION=eu-central-1 ./scripts/set-aws-secrets.sh staging
AWS_REGION=eu-central-1 ./scripts/set-aws-secrets.sh production
```

Скрипт генерує `SECRET_KEY` і пароль БД, а для production запитає SMTP-логін і пароль SES
(їх створюють у SES console → SMTP settings). Повторний запуск зберігає наявні значення;
`FORCE=1` перезаписує їх. **Не змінюйте `POSTGRES_PASSWORD` у SSM без `ALTER USER` у
PostgreSQL**: Compose підключиться з новим паролем, а база в томі пам'ятатиме старий.

### 4. Налаштування GitHub

У репозиторії: Settings → Secrets and variables → Actions → Variables додайте
`AWS_BUILD_ROLE_ARN` (output `github_build_role_arn` з bootstrap).

Далі для кожного environment (Settings → Environments → `staging` / `production`) додайте
змінні з `terraform output` відповідного середовища:

| Змінна | Значення |
| --- | --- |
| `AWS_REGION` | `eu-central-1` |
| `ECR_REGISTRY` | `ecr_registry` |
| `ECR_BACKEND_REPOSITORY` | `ecr_backend_repository` |
| `ECR_FRONTEND_REPOSITORY` | `ecr_frontend_repository` |
| `INSTANCE_ID` | `instance_id` |
| `ARTIFACTS_BUCKET` | `artifacts_bucket` |
| `DEPLOY_ROLE_ARN` | `deploy_role_arn` |
| `SITE_DOMAIN` | домен середовища, наприклад `staging.rehab.example.com` |

Для environment `production` увімкніть **Required reviewers** — production деплоїться лише
після ручного підтвердження. Для `staging` захист не потрібен.

Увімкніть branch protection для `main` з обов'язковими перевірками `Backend CI` і
`Frontend CI`, щоб у `main` потрапляли лише перевірені зміни.

### 5. Перший деплой

Зачекайте, доки хост зареєструється в SSM:

```bash
aws ssm describe-instance-information --region eu-central-1 \
  --filters "Key=InstanceIds,Values=<instance_id>" \
  --query 'InstanceInformationList[0].PingStatus' --output text
```

Має бути `Online`. Після цього: Actions → `Deploy` → **Run workflow**, виберіть
`environment` (`staging` або `production`) і ref (зазвичай `main`). Для `production`
підтвердьте deployment, якщо ввімкнені Required reviewers.

Workflow збере образи, завантажить compose-бандл у S3 і виконає деплой через SSM. Він
використовує незмінні теги (`sha-<commit>` для backend, `staging-<commit>` / `prod-<commit>`
для frontend). Якщо образ із таким тегом уже є, він не перезаписується, а повторно
використовується.

### 6. Оновлення, логи й відкат

- Кожен деплой перевіряє `/health` на хості, а потім публічний `https://<домен>`. Якщо
  `docker compose up --wait` падає, `deploy/deploy.sh` автоматично повертає попередню пару
  образів із `/opt/rehab/.previous.env`.
- Ручний відкат: запустіть `Deploy` з `environment=production` і старішим ref — незмінні
  образи вже в ECR.
- Логи: `aws logs tail /rehab/staging/app --follow` (або `/rehab/production/app`).
- Доступ до хоста без SSH: `aws ssm start-session --target <instance_id>`.
- Стан: `systemctl status rehab.service`, `docker compose ps` у `/opt/rehab`.

### 7. Бекапи

- `rehab-backup.timer` щодня о 02:30 UTC робить `pg_dump` у
  `s3://<artifacts>/backups/<environment>/` (зберігається 30 днів).
- Для production DLM щодня о 03:00 UTC знімає снапшот EBS-тому з даними (7 днів).
- Відновлення БД:

  ```bash
  aws s3 cp s3://<artifacts>/backups/production/<file>.dump.gz .
  gunzip -c <file>.dump.gz | docker compose --env-file /opt/rehab/.env \
    -f /opt/rehab/compose.yaml -f /opt/rehab/compose.aws.yaml \
    exec -T db pg_restore -U rehab -d rehab_ai --clean --if-exists
  ```

- `SECRET_KEY` можна ротувати через `FORCE=1` у `set-aws-secrets.sh` і повторний деплой:
  це завершує всі активні сесії.

### 8. Витрати

Орієнтовно для `eu-central-1` на on-demand: staging `t3.medium` + production `t3.large`,
два EIP, 30 GB root для staging і 30 + 50 GB gp3 для production, S3, ECR, CloudWatch і
Route 53 — близько **$100–115/міс**. Staging можна зупиняти (`aws ec2 stop-instances`) поза
робочими годинами — тоді залишаються витрати на EBS, EIP та S3.

### 9. Видалення

Том даних production має `prevent_destroy = true` (див.
`infra/modules/app-host/main.tf`), тому звичайний `terraform destroy` зупиниться. Щоб
видалити середовище навмисно, спершу приберіть том із state:

```bash
cd infra/envs/production
terraform state rm 'module.stack.module.host.aws_volume_attachment.data[0]'
terraform state rm 'module.stack.module.host.aws_ebs_volume.data[0]'
terraform destroy
```

У staging окремого тому немає (`data_volume_size = 0`), а бакети мають `force_destroy = true`,
тому достатньо `terraform destroy`. У production бакети відео й артефактів захищені
(`force_destroy = false`) — спорожніть їх перед `destroy`, інакше Terraform зупиниться.
Снапшоти EBS лишаються після видалення й можуть коштувати гроші — приберіть їх у консолі
EC2 → Snapshots, якщо вони більше не потрібні. State-бакет і таблиця блокувань мають
`force_destroy = false` і не видаляються разом із середовищем. ECR-репозиторії спільні для
обох середовищ, тому їх видаляють окремо.

### Ручний сервер без AWS

Без AWS стек усе ще можна підняти за [серверним шаблоном](.env.production.example) із
локальним RustFS та власним reverse proxy. Заповніть `POSTGRES_PASSWORD`, `SECRET_KEY`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY`, HTTPS-адреси в `CORS_ORIGINS`, `VITE_API_BASE_URL`,
`S3_PUBLIC_ENDPOINT_URL` і виконайте `docker compose up --build --wait`. Сайт і API мають
бути на одному origin: проксі направляє `/api/*`, `/health` і `/docs` на бекенд, решту — на
фронтенд (так само, як [`deploy/Caddyfile`](deploy/Caddyfile)). Проксі має зберігати `Host`
і шлях для підписаних S3-запитів. Для production задайте
`ENVIRONMENT=production` і `COOKIE_SECURE=true`; PostgreSQL і Redis не публікуються назовні.

## Ролі й авторизація

Ролі зберігаються в таблиці `users` і читаються з БД на кожен запит, а не з токена.
Є лише дві ролі:

| Роль | Що може |
| --- | --- |
| Пацієнт | Приймати й відхиляти запрошення лікарів, бачити призначені вправи, виконувати їх із записом відео або без, ставити запитання лікарю, дивитися власну історію |
| Лікар | Запрошувати пацієнтів, вести бібліотеку вправ, призначати плани, дивитися історію пацієнтів, відповідати на запитання, архівувати й відновлювати пацієнтів, керувати тарифом |

На сторінці `/register` обирають «Пацієнт» або «Лікар»; роль активна одразу після
реєстрації, без підтвердження. Зміна ролі чи блокування облікового запису в БД діє на
наступний же запит.

Вхід і реєстрація повертають короткоживучий access JWT (15 хвилин) у відповіді. Він зберігається
лише в пам'яті браузера. Refresh-токен живе в cookie `HttpOnly; Secure; SameSite=Strict`,
зберігається в БД лише як SHA-256-хеш і обертається при кожному оновленні; повторне
використання старого токена завершує всю родину сесій. Cookie надсилається тільки на
`/api/v1/auth/*`, а запити з cookie захищені перевіркою `Origin`.

**Оновлення зі старої версії:** міграція `0014` видаляє всі старі облікові записи
та пов'язані дані, бо вони жили в зовнішньому сервісі й не мають паролів у цій БД. Після
оновлення потрібно зареєструватися заново.

## Тарифи для лікарів

Тариф обмежує кількість **активних** пацієнтів лікаря. Місце займають активні пацієнти та
запрошення, які ще очікують відповіді. Заархівований пацієнт у ліміт не входить.

| Код | Назва | Активних пацієнтів | Ціна |
| --- | --- | --- | --- |
| `free` | Безкоштовний | 5 | 0 ₴ / міс |
| `standard` | Стандарт | 15 | 499 ₴ / міс |
| `pro` | Професійний | 30 | 899 ₴ / міс |

Новий користувач починає з `free`. Коли ліміт досягнуто, запрошення пацієнта, прийняття
запрошення та відновлення з архіву повертають `409` із кодом `patient_limit_reached`.

Тарифи видно на публічній сторінці `/pricing` (посилання є у футері). Лікар змінює тариф
там само або в кабінеті. **Оплата тестова:** `PAYMENT_PROVIDER=mock` схвалює кожен платіж і
нічого не списує. Тариф діє, поки його не змінять, автопродовження немає.

Деталі API та ліміту: [`backend/README.md`](backend/README.md#тарифи-й-ліміт-активних-пацієнтів).

## Що входить до стеку

- `frontend` — збірка Vite у nginx, SPA fallback. Див. [`frontend/README.md`](frontend/README.md).
- `mobile` — додаток для Android, який відкриває сайт на весь екран; у Compose не входить. Див.
  [`mobile/README.md`](mobile/README.md).
- `backend` — FastAPI + Uvicorn. Під час старту застосовує міграції БД
  (`alembic upgrade head`). Див. [`backend/README.md`](backend/README.md); створення міграції
  описано в розділі [«Міграції БД»](backend/README.md#міграції-бд-alembic).
- `celery-worker` — фоновий воркер для аналізу відео.
- `db` — PostgreSQL 16.
- `redis` — Redis 7 (брокер Celery).
- `s3` — локальне S3-сумісне сховище відео (RustFS, профіль Compose `local-s3`).
  `s3-init` створює бакет `S3_BUCKET` і застосовує дозволені джерела з `CORS_ORIGINS`.
  В AWS ці сервіси не запускаються: бекенд працює з реальним S3 через IAM-роль хоста.

## Налаштування

Порти, адреси, паролі та версії сервісів Compose налаштовуються в одному кореневому `.env`.
Редагуйте його й застосовуйте зміни командою `docker compose up --build --wait`.
`VITE_API_BASE_URL` вбудовується у фронтенд під час збірки, тому після його зміни потрібен
`--build`. Щоб запустити порожній локальний стек без демо, встановіть `SEED_DEMO_DATA=false`.

`SECRET_KEY` використовується для підпису access-токенів. Зміна ключа робить видані
access-токени недійсними.

## Тести й перевірки

Обидва набори запускаються в CI (`.github/workflows`) на кожен push і pull request.

| Що | Команда | Де |
| --- | --- | --- |
| Тести фронтенда | `npm test` | `frontend/` |
| Типи, лінтер, формат, збірка | `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` | `frontend/` |
| Тести фронтенда в Docker | `docker compose --profile test run --build --rm frontend-test` | корінь |
| Тести backend у Docker | `docker compose --profile test run --build --rm backend-test` | корінь |
| Тести backend без Docker | `pytest -q` (потрібен PostgreSQL) | `backend/` |
| Міграції | `alembic upgrade head`, `alembic check` | `backend/` |

Подробиці та налаштування: [`backend/README.md`](backend/README.md#тести-та-ci) і
[`frontend/README.md`](frontend/README.md#тести).

## Безпека

Для production застосуйте [розгортання в AWS](#розгортання-в-aws).

- секрети зберігаються в SSM Parameter Store, а не в Git, Terraform state чи образах;
- GitHub Actions не має довгоживучих ключів: доступ видається через OIDC на один запуск;
- SSH вимкнений за замовчуванням, адміністрування йде через SSM Session Manager;
- не виставляйте застосунок без обмеження частоти запитів на зовнішньому балансуванні;
- замініть mock-платежі справжнім провайдером, перш ніж брати гроші за тарифи;
- зверніть увагу, що роль лікаря видається одразу після реєстрації: за потреби додайте
  перевірку лікарів (підтвердження пошти, ліцензія) до відкриття цієї можливості.

## Розробка без Docker

Інструкції для окремого запуску backend і frontend є в
[`backend/README.md`](backend/README.md#запуск-локально) та
[`frontend/README.md`](frontend/README.md#команди).
