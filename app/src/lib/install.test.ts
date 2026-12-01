import { expect, test } from 'vitest'
import { inAppBrowser, iphoneSafari } from './install'

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1'
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0'

test('iPhone Safari is told apart from Chrome and in-app browsers', () => {
  expect(iphoneSafari(SAFARI)).toBe(true)
  expect(iphoneSafari(CHROME_IOS)).toBe(false)
  expect(inAppBrowser(INSTAGRAM)).toBe(true)
  expect(inAppBrowser(SAFARI)).toBe(false)
})

test('the install pictures match the browser', async () => {
  const { guideKind } = await import('./install')
  expect(guideKind(SAFARI)).toBe('ios-safari')
  expect(guideKind(SAFARI.replace('Version/18.0', 'Version/26.0'))).toBe('ios-safari-26')
  expect(guideKind(CHROME_IOS)).toBe('ios-chrome')
  expect(guideKind(INSTAGRAM)).toBe('inapp')
  expect(guideKind('Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36')).toBe('android-samsung')
  expect(guideKind('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe('android')
  expect(guideKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15')).toBe('mac-safari')
  expect(guideKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('desktop')
  expect(guideKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0')).toBe('desktop-other')
})
