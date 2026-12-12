import { useState } from 'react'
import { DownloadIcon } from '../components/Icons'
import { PageHeading } from '../components/PageHeading'
import { ANDROID_APK_URL, readAndroidVersion } from '../lib/androidApp'

export function DownloadPage() {
  const [inApp] = useState(() => readAndroidVersion() !== null)

  return (
    <div className="download">
      <PageHeading
        eyebrow="Мобільний додаток"
        title="AIRehab на телефоні"
        lead="Той самий кабінет на весь екран, з іконкою серед ваших додатків. Для роботи потрібен інтернет."
      />

      {inApp && (
        <div className="success-message" role="status">
          Ви вже користуєтеся додатком AIRehab.
        </div>
      )}

      <div className="download-grid">
        <section className="card download-card" aria-labelledby="download-android">
          <h2 id="download-android">Android</h2>
          <ol>
            <li>Завантажте файл і відкрийте його.</li>
            <li>
              Додатка немає в Google Play, тому телефон попросить дозвіл на встановлення з браузера.
              Надайте його.
            </li>
            <li>Відкрийте AIRehab і увійдіть зі своїм email і паролем.</li>
          </ol>
          <a className="button button--primary button--block" href={ANDROID_APK_URL}>
            <DownloadIcon aria-hidden="true" />
            Завантажити для Android
          </a>
          <p className="download-card__note">Android 8 або новіший, потрібен браузер Chrome.</p>
        </section>

        <section className="card download-card" aria-labelledby="download-iphone">
          <h2 id="download-iphone">iPhone</h2>
          <ol>
            <li>Відкрийте сайт AIRehab у Safari.</li>
            <li>Натисніть «Поділитися», а потім «На початковий екран».</li>
            <li>Відкривайте AIRehab з іконки, що з’явилася.</li>
          </ol>
          <p className="download-card__note">Завантажувати файл для iPhone не потрібно.</p>
        </section>

        <section className="card download-card download-card--qr" aria-labelledby="download-qr">
          <h2 id="download-qr">Ви за комп’ютером?</h2>
          <p>Наведіть камеру телефона на код, щоб відкрити цю сторінку на ньому.</p>
          <img
            src="/download-qr.svg"
            width="184"
            height="184"
            alt="QR-код з адресою цієї сторінки"
          />
        </section>
      </div>
    </div>
  )
}
