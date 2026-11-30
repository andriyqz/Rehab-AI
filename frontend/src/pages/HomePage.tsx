import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { ErrorMessage } from '../components/ErrorMessage'
import {
  ActivityIcon,
  ArrowRightIcon,
  ChartIcon,
  CheckIcon,
  HeartPulseIcon,
  ShieldCheckIcon,
} from '../components/Icons'

const FEATURES = [
  {
    icon: ActivityIcon,
    title: 'AI-аналіз рухів',
    text: 'Комп’ютерний зір оцінює якість виконання вправ і допомагає помічати відхилення, які складно побачити неозброєним оком.',
  },
  {
    icon: HeartPulseIcon,
    title: 'Персональний план',
    text: 'Терапевт призначає вправи з урахуванням стану, цілей і темпу відновлення. Пацієнт бачить зрозумілі кроки на кожен день.',
  },
  {
    icon: ChartIcon,
    title: 'Контроль прогресу',
    text: 'Результати сесій зберігаються в одному місці. Динаміка точності та регулярність занять завжди під рукою у пацієнта й фахівця.',
  },
]

const STEPS = [
  {
    title: 'Увійдіть у свій кабінет',
    text: 'Єдиний захищений вхід до кабінету пацієнта або терапевта. Ваш пароль надійно захищений.',
  },
  {
    title: 'Отримайте план',
    text: 'Терапевт формує індивідуальну програму та призначає вправи, які відповідають вашому етапу відновлення.',
  },
  {
    title: 'Рухайтеся вперед',
    text: 'Виконуйте заняття, переглядайте результати AI-аналізу та разом із фахівцем коригуйте програму.',
  },
]

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <span className="hero-visual__orbit hero-visual__orbit--outer" />
      <span className="hero-visual__orbit hero-visual__orbit--inner" />

      <div className="motion-card">
        <div className="motion-card__top">
          <span className="live-dot" />
          Аналіз руху
          <span className="motion-card__time">00:24</span>
        </div>
        <div className="motion-card__figure">
          <svg viewBox="0 0 250 320">
            <circle cx="128" cy="47" r="20" />
            <path d="M128 67v78M128 92l-53 42M128 92l52 36M128 145l-38 93M128 145l48 91" />
            <circle cx="75" cy="134" r="5" />
            <circle cx="180" cy="128" r="5" />
            <circle cx="90" cy="238" r="5" />
            <circle cx="176" cy="236" r="5" />
          </svg>
          <span className="joint-label joint-label--good">
            <i />
            Плече · добре
          </span>
          <span className="joint-label joint-label--warn">
            <i />
            Коліно · +4°
          </span>
        </div>
        <div className="motion-card__score">
          <div>
            <small>Точність руху</small>
            <strong>
              8.6<span>/10</span>
            </strong>
          </div>
          <span className="mini-bars">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>

      <div className="float-card float-card--top">
        <span>
          <CheckIcon />
        </span>
        <div>
          <b>План на сьогодні</b>
          <small>2 із 3 вправ виконано</small>
        </div>
      </div>
      <div className="float-card float-card--bottom">
        <span>
          <ChartIcon />
        </span>
        <div>
          <b>+18% за місяць</b>
          <small>Ваш рух стає впевненішим</small>
        </div>
      </div>
    </div>
  )
}

export function HomePage() {
  const { authenticated, initError } = useAuth()

  return (
    <div className="home">
      {initError && (
        <div className="home-notice">
          <ErrorMessage
            title="Сервіс входу тимчасово недоступний"
            message={initError}
            onRetry={() => window.location.reload()}
            retryLabel="Перевірити знову"
          />
        </div>
      )}

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__grid">
          <div className="hero__copy">
            <p className="eyebrow">Рухайтеся впевнено. Ми поруч.</p>
            <h1 id="hero-title">
              Реабілітація, яка <em>рухається разом</em> із вами
            </h1>
            <p className="hero__lead">
              Виконуйте вправи вдома під наглядом свого фізіотерапевта. AI допоможе покращити
              техніку, а лікар бачитиме ваш поступ.
            </p>

            <div className="hero__actions">
              {authenticated ? (
                <Link to="/profile" className="button button--primary button--lg">
                  Відкрити кабінет
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="button button--primary button--lg">
                    Почати безкоштовно
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                  <Link to="/login" className="button button--ghost button--lg">
                    У мене вже є акаунт
                  </Link>
                </>
              )}
            </div>

            <ul className="hero__trust">
              <li>
                <ShieldCheckIcon aria-hidden="true" />
                Дані захищені
              </li>
              <li>
                <CheckIcon aria-hidden="true" />
                Під контролем лікаря
              </li>
            </ul>
          </div>

          <HeroVisual />
        </div>
      </section>

      <section className="section" id="features" aria-labelledby="features-title">
        <div className="section__heading">
          <p className="eyebrow">Можливості платформи</p>
          <h2 id="features-title">Все необхідне для послідовного відновлення</h2>
          <p>
            AIRehab об’єднує роботу пацієнта, терапевта та AI-аналізу в єдиному зрозумілому процесі.
          </p>
        </div>

        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article className="feature-card" key={title}>
              <span className="feature-card__icon" aria-hidden="true">
                <Icon />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="steps-title">
        <div className="section__heading section__heading--center">
          <p className="eyebrow">Як це працює</p>
          <h2 id="steps-title">Три прості кроки до контрольованого прогресу</h2>
        </div>

        <ol className="steps-grid">
          {STEPS.map((step, index) => (
            <li className="step-card" key={step.title}>
              <span className="step-card__number">{String(index + 1).padStart(2, '0')}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cta-band" aria-labelledby="cta-title">
        <div>
          <p className="eyebrow eyebrow--light">AIRehab</p>
          <h2 id="cta-title">
            {authenticated ? 'Продовжуйте свій шлях до відновлення' : 'Готові почати реабілітацію?'}
          </h2>
          <p>
            {authenticated
              ? 'Усі дані профілю та роль доступні в особистому кабінеті.'
              : 'Створіть захищений обліковий запис і відкрийте персональний кабінет.'}
          </p>
        </div>

        <div className="cta-band__actions">
          {authenticated ? (
            <Link to="/profile" className="button button--light button--lg">
              Відкрити профіль
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link to="/register" className="button button--light button--lg">
                Зареєструватися
                <ArrowRightIcon aria-hidden="true" />
              </Link>
              <Link to="/login" className="button button--on-dark button--lg">
                Увійти
              </Link>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
