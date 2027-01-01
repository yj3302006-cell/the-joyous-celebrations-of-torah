const PROJECT_ID = 'torah-infused-weddings';
const FIREBASE_API_KEY = 'AIzaSyDoaaJtVup0EE5b9dZdONioL4z4H9Wn2GU';
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';
const SUBSCRIBERS_SHEET = 'נרשמים';
const WEDDING_EMAIL_SENDER_NAME = 'עדכוני שמחות רנה של תורה - כרמיאל';
const LEGACY_EMAIL_HISTORY_SHEETS = ['שליחות', 'מענה לפניות', 'שליחות בדיקה'];
const EMAIL_CACHE_TTL_SECONDS = 21600;
const WEDDING_DELIVERY_PROPERTY_PREFIX = 'wedding_sent_';
const WEDDING_CLEANUP_PROPERTY_PREFIX = 'wedding_card_cleaned_';
const WEDDING_CARD_IMAGE_FOLDER_PROPERTY = 'WEDDING_CARD_IMAGE_FOLDER_ID';
const MONTHLY_CALENDAR_IMAGE_FOLDER_PROPERTY = 'MONTHLY_CALENDAR_IMAGE_FOLDER_ID';
const OWNER_EMAILS = new Set([
  'yj330330@gmail.com',
  'g0548533206@gmail.com',
  'yj3302006@gmail.com',
]);
const WEDDING_EMAIL_SITE_URL = 'https://torah-infused-weddings.web.app';

function doGet(e) {
  const parameters = e && e.parameter ? e.parameter : {};
  const action = String(parameters.action || '');

  if (action === 'confirmUnsubscribe') {
    return unsubscribeConfirmationPage_(parameters);
  }

  const callback = String(parameters.callback || '');
  if (!/^[A-Za-z_$][A-Za-z0-9_$]{0,80}$/.test(callback)) {
    return HtmlService.createHtmlOutput('בקשה לא תקינה.');
  }

  try {
    if (action === 'subscribe') return jsonp_(callback, subscribe_(parameters));
    if (action === 'unsubscribe') return jsonp_(callback, unsubscribe_(parameters));
    if (action === 'listEmailSubscribers') return jsonp_(callback, listEmailSubscribers_(parameters));
    if (action === 'sendFeedbackReply') return jsonp_(callback, sendFeedbackReply_(parameters));
    if (action === 'sendTestWeddingEmail') return jsonp_(callback, sendTestWeddingEmail_(parameters));
    if (action === 'sendTestMonthlyCalendarEmail') return jsonp_(callback, sendTestMonthlyCalendarEmail_(parameters));
    if (action === 'sendAdminInvitation') return jsonp_(callback, sendAdminInvitation_(parameters));
    if (action === 'weddingCardImageStatus') return jsonp_(callback, weddingCardImageStatus_(parameters));
    if (action === 'deleteWeddingCardImage') return jsonp_(callback, deleteWeddingCardImage_(parameters));
    return jsonp_(callback, { ok: false, error: 'unknown_action' });
  } catch (error) {
    return jsonp_(callback, { ok: false, error: 'request_failed' });
  }
}

function doPost(e) {
  const parameters = e && e.parameter ? e.parameter : {};
  if (parameters.action === 'confirmUnsubscribe') {
    const removed = unsubscribeById_(parameters.subscriberId, parameters.token);
    return HtmlService.createHtmlOutput(
      removed
        ? '<div dir="rtl" style="font-family:Arial,sans-serif;text-align:center;margin:3rem"><h1>ההרשמה הוסרה</h1><p>לא יישלחו אליך עוד כרטיסיות חתונה.</p></div>'
        : '<div dir="rtl" style="font-family:Arial,sans-serif;text-align:center;margin:3rem"><h1>לא ניתן להסיר את ההרשמה</h1><p>ייתכן שהקישור אינו תקין או שההרשמה כבר הוסרה.</p></div>'
    );
  }

  const postData = e && e.postData;
  const contentType = postData && String(postData.type || '').split(';')[0].toLowerCase();
  const body = postData && postData.contents
    && (contentType === 'application/json' || contentType === 'text/plain')
    ? JSON.parse(postData.contents)
    : parameters;
  if (body.action === 'sendManualEmailToSubscribers') {
    return postMessageResponse_(body.callbackId, sendManualEmailToSubscribers_(body));
  }
  if (body.action === 'sendTestMonthlyCalendarEmail') {
    return postMessageResponse_(body.callbackId, sendTestMonthlyCalendarEmail_(body));
  }
  if (body.action === 'storeWeddingCardImage') {
    return ContentService.createTextOutput(JSON.stringify(storeWeddingCardImage_(body)))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (body.action === 'deleteWeddingCardImage') {
    return ContentService.createTextOutput(JSON.stringify(deleteWeddingCardImage_(body)))
      .setMimeType(ContentService.MimeType.JSON);
  }
  return HtmlService.createHtmlOutput('בקשה לא תקינה.');
}

function setupWeddingEmailAutomation() {
  getSubscriberSpreadsheet_();
  getWeddingCardImagesFolder_(true);
  getMonthlyCalendarImagesFolder_(true);
  ScriptApp.getProjectTriggers()
    .filter(function (trigger) { return trigger.getHandlerFunction() === 'sendWeddingEmails'; })
    .forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
  ScriptApp.newTrigger('sendWeddingEmails').timeBased().everyMinutes(5).create();
}

function subscribe_(parameters) {
  const email = String(parameters.email || '').trim().toLowerCase();
  const name = String(parameters.name || '').trim();
  const shiurim = getRequestedShiurim_(parameters);
  const deliveryDay = getRequestedDeliveryDay_(parameters.deliveryDay);
  const deliveryHour = getRequestedDeliveryHour_(parameters.deliveryHour);
  if (!isValidEmail_(email)) return { ok: false, error: 'invalid_email' };
  if (!name || name.length > 120) return { ok: false, error: 'invalid_name' };
  if (!shiurim) return { ok: false, error: 'invalid_shiurim' };
  if (!deliveryDay || !deliveryHour) return { ok: false, error: 'invalid_delivery_schedule' };
  if (parameters.consent !== 'true') return { ok: false, error: 'consent_required' };
  if (parameters.website) return { ok: false, error: 'invalid_request' };

  const cache = CacheService.getScriptCache();
  const subscriberId = sha256Hex_(email);
  const cacheKey = 'subscribe_' + subscriberId;
  const providedToken = String(parameters.unsubscribeToken || '');
  if (cache.get(cacheKey) && !providedToken) return { ok: false, error: 'already_registered' };

  const spreadsheet = getSubscriberSpreadsheet_();
  const lock = LockService.getScriptLock();
  let subscription;
  lock.waitLock(10000);
  try {
    const sheet = spreadsheet.getSheetByName(SUBSCRIBERS_SHEET);
    const values = sheet.getDataRange().getValues();
    let existingRow = 0;
    for (let index = 1; index < values.length; index += 1) {
      if (String(values[index][1]).toLowerCase() === email) {
        existingRow = index + 1;
        if (values[index][3] === 'פעיל') {
          if (!providedToken || providedToken !== String(values[index][5] || '')) {
            cache.put(cacheKey, '1', 3600);
            return { ok: false, error: 'already_registered' };
          }

          const consentAt = new Date();
          const storedRegistrationDate = values[index][4];
          const registeredAt = storedRegistrationDate instanceof Date
            && !isNaN(storedRegistrationDate.getTime())
            ? storedRegistrationDate
            : consentAt;
          sheet.getRange(existingRow, 3).setValue(JSON.stringify(shiurim));
          sheet.getRange(existingRow, 7).setValue(consentAt);
          sheet.getRange(existingRow, 8).setValue(name);
          sheet.getRange(existingRow, 9, 1, 2).setValues([[deliveryDay, deliveryHour]]);
          cache.put(cacheKey, '1', 3600);
          subscription = {
            email: email,
            name: name,
            shiurim: shiurim,
            deliveryDay: deliveryDay,
            deliveryHour: deliveryHour,
            subscriberId: subscriberId,
            unsubscribeToken: providedToken,
            registeredAt: registeredAt,
            consentAt: consentAt,
            updated: true,
          };
        }
        break;
      }
    }

    if (!subscription) {
      const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      const registeredAt = new Date();
      const row = [
        subscriberId,
        email,
        JSON.stringify(shiurim),
        'פעיל',
        registeredAt,
        token,
        registeredAt,
        name,
        deliveryDay,
        deliveryHour,
      ];
      if (existingRow) {
        sheet.getRange(existingRow, 1, 1, row.length).setValues([row]);
      } else {
        sheet.appendRow(row);
      }
      cache.put(cacheKey, '1', 3600);
      subscription = {
        email: email,
        name: name,
        shiurim: shiurim,
        deliveryDay: deliveryDay,
        deliveryHour: deliveryHour,
        subscriberId: subscriberId,
        unsubscribeToken: token,
        registeredAt: registeredAt,
        consentAt: registeredAt,
        updated: false,
      };
    }
  } finally {
    lock.releaseLock();
  }

  try {
    sendSubscriptionConfirmationEmail_(subscription);
    return {
      ok: true,
      registered: true,
      confirmationEmailSent: true,
      unsubscribeToken: subscription.unsubscribeToken,
      updated: subscription.updated,
    };
  } catch (error) {
    console.error('Subscription confirmation email failed.');
    return {
      ok: false,
      registered: true,
      confirmationEmailSent: false,
      error: 'confirmation_email_failed',
      unsubscribeToken: subscription.unsubscribeToken,
      updated: subscription.updated,
    };
  }
}

function getRequestedShiurim_(parameters) {
  const groups = getWeddingGroups_();
  const requestedGroupIds = new Set(groups.map(function (group) { return group.id; }));
  groups.forEach(function (group) {
    requestedGroupIds.add(group.name);
    group.legacyNames.forEach(function (legacyName) {
      requestedGroupIds.add(legacyName);
    });
  });
  let values;
  if (parameters.categories) {
    try {
      values = JSON.parse(String(parameters.categories));
    } catch (error) {
      return null;
    }
  } else {
    values = parameters.shiur ? [parameters.shiur] : [];
  }
  if (!Array.isArray(values) || !values.length) return null;
  const shiurim = Array.from(new Set(values.map(function (value) {
    return typeof value === 'string' ? value.trim() : '';
  })));
  if (shiurim.some(function (shiur) { return !requestedGroupIds.has(shiur); })) {
    return null;
  }
  return Array.from(new Set(shiurim.map(function (value) {
    return findWeddingGroupId_(value, groups);
  }).filter(function (groupId) { return Boolean(groupId); })));
}

function getRequestedDeliveryDay_(value) {
  const day = String(value || 'same_day');
  return day === 'same_day' || day === 'day_before' || day === 'two_days_before' ? day : null;
}

function getRequestedDeliveryHour_(value) {
  const rawHour = value === undefined || value === null || value === '' ? '12' : String(value).trim();
  const hour = /^\d$/.test(rawHour) ? '0' + rawHour : rawHour;
  return /^(?:[01]\d|2[0-3])$/.test(hour) ? hour : null;
}

function getStoredDeliveryDay_(value) {
  const day = String(value || '');
  return day === 'day_before' || day === 'two_days_before' ? day : 'same_day';
}

function getDeliveryDayOffset_(deliveryDay) {
  if (deliveryDay === 'two_days_before') return 2;
  if (deliveryDay === 'day_before') return 1;
  return 0;
}

function getStoredDeliveryHour_(value) {
  return getRequestedDeliveryHour_(value) || '12';
}

function getStoredShiurim_(value, groups) {
  const stored = String(value || '').trim();
  if (!stored) return [];
  try {
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      return Array.from(new Set(parsed.map(function (item) {
        return typeof item === 'string' ? findWeddingGroupId_(item, groups) : '';
      }).filter(function (groupId) { return Boolean(groupId); })));
    }
  } catch (error) {
    // Older registrations store one plain-text shiur.
  }
  const groupId = findWeddingGroupId_(stored, groups);
  return groupId ? [groupId] : [];
}

function getWeddingGroups_() {
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/config/groups?key=' + encodeURIComponent(FIREBASE_API_KEY);
  const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const status = response.getResponseCode();
  if (status === 404) return [];
  if (status < 200 || status >= 300) {
    throw new Error('Could not load wedding groups from Firestore (HTTP ' + status + ').');
  }
  const document = JSON.parse(response.getContentText());
  const settings = firestoreFieldsToObject_(document.fields || {});
  const seenIds = new Set();
  const groups = (Array.isArray(settings.groups) ? settings.groups : []).flatMap(function (item) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') return [];
    const id = item.id.trim();
    const name = item.name.trim();
    if (!id || !name || seenIds.has(id)) return [];
    seenIds.add(id);
    const legacyNames = Array.isArray(item.legacyNames)
      ? Array.from(new Set(item.legacyNames.filter(function (legacyName) {
          return typeof legacyName === 'string' && legacyName.trim();
        }).map(function (legacyName) { return legacyName.trim(); })))
      : [];
    return [{ id: id, name: name, legacyNames: legacyNames }];
  });
  return groups;
}

function findWeddingGroupId_(value, groups) {
  const normalized = String(value || '').trim();
  if (!normalized) return '';
  const group = groups.find(function (item) { return item.id === normalized; })
    || groups.find(function (item) { return item.name === normalized; })
    || groups.find(function (item) { return item.legacyNames.indexOf(normalized) !== -1; });
  return group ? group.id : '';
}

function getWeddingGroupNames_(groupIds, groups) {
  return groupIds.map(function (groupId) {
    const group = groups.find(function (item) { return item.id === groupId; });
    return group ? group.name : '';
  }).filter(function (name) { return Boolean(name); });
}

function getRequestedGroupIds_(value, groups) {
  if (value === undefined || value === null || value === '') return [];
  let parsed;
  try {
    parsed = JSON.parse(String(value));
  } catch (error) {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const requested = Array.from(new Set(parsed.map(function (item) {
    return typeof item === 'string' ? findWeddingGroupId_(item, groups) : '';
  })));
  if (requested.length > groups.length || requested.some(function (groupId) { return !groupId; })) {
    return null;
  }
  return requested;
}

function listEmailSubscribers_(parameters) {
  const idToken = String(parameters.idToken || '');
  if (idToken.length < 100 || idToken.length > 5000) return { ok: false, error: 'invalid_request' };
  if (!authenticateFeedbackManager_(idToken)) return { ok: false, error: 'unauthorized' };

  const sheet = getSubscriberSpreadsheet_().getSheetByName(SUBSCRIBERS_SHEET);
  const values = sheet.getDataRange().getValues();
  const groups = getWeddingGroups_();
  const subscribers = values.slice(1).map(function (row) {
    const registeredAt = row[4] instanceof Date ? row[4].toISOString() : String(row[4] || '');
    return {
      name: String(row[7] || ''),
      email: String(row[1] || ''),
      groupIds: getStoredShiurim_(row[2], groups),
      status: String(row[3] || ''),
      registeredAt: registeredAt,
      deliveryDay: getStoredDeliveryDay_(row[8]),
      deliveryHour: getStoredDeliveryHour_(row[9]),
    };
  }).filter(function (subscriber) { return subscriber.email; });
  return { ok: true, subscribers: subscribers };
}

function sendManualEmailToSubscribers_(parameters) {
  const subject = String(parameters.subject || '').trim();
  const body = String(parameters.body || '').trim();
  const requestId = String(parameters.requestId || '');
  const idToken = String(parameters.idToken || '');
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(requestId)
      || idToken.length < 100
      || idToken.length > 5000
      || !subject
      || subject.length > 200
      || /[\r\n]/.test(subject)
      || !body
      || body.length > 10000) {
    return { ok: false, error: 'invalid_request' };
  }

  const manager = authenticateFeedbackManager_(idToken);
  if (!manager) return { ok: false, error: 'unauthorized' };

  const groups = getWeddingGroups_();
  const requestedGroups = getRequestedGroupIds_(parameters.groupIds, groups);
  if (requestedGroups === null) return { ok: false, error: 'invalid_groups' };

  const cache = CacheService.getScriptCache();
  const requestCacheKey = 'manual_email_' + requestId;
  const payloadHash = sha256Hex_(subject + '\n' + body + '\n' + JSON.stringify(requestedGroups));
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const cachedResult = cache.get(requestCacheKey);
    if (cachedResult) {
      const cached = JSON.parse(cachedResult);
      if (cached.payloadHash !== payloadHash) return { ok: false, error: 'request_mismatch' };
      if (cached.status === 'sending') return { ok: false, error: 'send_in_progress' };
      return Object.assign(cached.result, { alreadySent: true });
    }
    cache.put(requestCacheKey, JSON.stringify({ status: 'sending', payloadHash: payloadHash }), 600);
  } finally {
    lock.releaseLock();
  }

  const sheet = getSubscriberSpreadsheet_().getSheetByName(SUBSCRIBERS_SHEET);
  const values = sheet.getDataRange().getValues();
  const seenEmails = new Set();
  const recipients = [];
  let failedCount = 0;
  let invalidAddressCount = 0;
  values.slice(1).forEach(function (row) {
    if (String(row[3] || '') !== 'פעיל') return;
    if (requestedGroups.length) {
      const subscriberGroups = getStoredShiurim_(row[2], groups);
      if (!requestedGroups.some(function (groupId) {
        return subscriberGroups.indexOf(groupId) !== -1;
      })) return;
    }
    const email = String(row[1] || '').trim().toLowerCase();
    if (!email || seenEmails.has(email)) return;
    seenEmails.add(email);
    if (!isValidEmail_(email)) {
      failedCount += 1;
      invalidAddressCount += 1;
      return;
    }
    recipients.push({
      email: email,
      subscriberId: String(row[0] || ''),
      unsubscribeToken: String(row[5] || ''),
    });
  });

  let sentCount = 0;
  let attemptedCount = 0;
  const remainingQuota = MailApp.getRemainingDailyQuota();
  recipients.forEach(function (recipient) {
    const recipientCacheKey = requestCacheKey + '_' + sha256Hex_(recipient.email);
    if (cache.get(recipientCacheKey) === 'sent') {
      sentCount += 1;
      return;
    }
    if (attemptedCount >= remainingQuota) {
      failedCount += 1;
      return;
    }
    attemptedCount += 1;
    try {
      const unsubscribeUrl = /^[a-f0-9]{64}$/.test(recipient.subscriberId)
        && /^[a-f0-9]{64}$/.test(recipient.unsubscribeToken)
        ? makeUnsubscribeUrl_(recipient.subscriberId, recipient.unsubscribeToken)
        : '';
      const unsubscribeText = unsubscribeUrl
        ? '\n\nלהסרת ההרשמה לעדכוני מייל: ' + unsubscribeUrl
        : '';
      const plainBody = body + unsubscribeText;
      const htmlBody = '<div dir="rtl" style="font-family:Arial,sans-serif;white-space:pre-wrap">'
        + escapeHtml_(body).replace(/\r\n?|\n/g, '<br>')
        + (unsubscribeUrl
          ? '<hr style="border:0;border-top:1px solid #ddd;margin:24px 0">'
            + '<p style="font-size:13px;color:#666"><a href="' + escapeHtml_(unsubscribeUrl)
            + '">להסרת ההרשמה לעדכוני מייל</a></p>'
          : '')
        + '</div>';
      GmailApp.sendEmail(recipient.email, subject, plainBody, {
        htmlBody: htmlBody,
        name: WEDDING_EMAIL_SENDER_NAME,
        ...getFeedbackReplyOptions_(idToken, manager.email),
      });
      cache.put(recipientCacheKey, 'sent', EMAIL_CACHE_TTL_SECONDS);
      sentCount += 1;
    } catch (error) {
      failedCount += 1;
      console.error('Manual subscriber email delivery failed.');
    }
  });

  const result = {
    ok: true,
    sentCount: sentCount,
    failedCount: failedCount,
    recipientCount: recipients.length + invalidAddressCount,
  };
  cache.put(requestCacheKey, JSON.stringify({
    status: 'complete',
    payloadHash: payloadHash,
    result: result,
  }), EMAIL_CACHE_TTL_SECONDS);
  return result;
}

function unsubscribe_(parameters) {
  const email = String(parameters.email || '').trim().toLowerCase();
  const token = String(parameters.unsubscribeToken || '');
  if (!isValidEmail_(email)) return { ok: false, error: 'invalid_request' };
  const removed = unsubscribeById_(sha256Hex_(email), token);
  return { ok: removed, error: removed ? undefined : 'not_found' };
}

function sendFeedbackReply_(parameters) {
  const feedbackId = String(parameters.feedbackId || '');
  const requestId = String(parameters.replyRequestId || '');
  const idToken = String(parameters.idToken || '');
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(feedbackId)
      || !/^[A-Za-z0-9_-]{1,100}$/.test(requestId)
      || idToken.length < 100
      || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }

  const manager = authenticateFeedbackManager_(idToken);
  if (!manager) return { ok: false, error: 'unauthorized' };

  const feedback = getFeedbackDocument_(feedbackId, idToken);
  const fields = feedback.fields || {};
  const replyText = String(firestoreValueToJs_(fields.replyDraftText) || '').trim();
  const storedRequestId = String(firestoreValueToJs_(fields.replyRequestId) || '');
  const recipient = String(firestoreValueToJs_(fields.senderEmail) || '').trim().toLowerCase();
  if (storedRequestId !== requestId || !replyText || replyText.length > 20000 || !isValidEmail_(recipient)) {
    return { ok: false, error: 'draft_not_found' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'reply_' + requestId;
  try {
    const cachedStatus = cache.get(cacheKey);
    if (cachedStatus === 'sent') return { ok: true, sent: true, alreadySent: true };
    if (cachedStatus === 'sending') return { ok: false, error: 'reply_in_progress' };
    cache.put(cacheKey, 'sending', 300);

    try {
      const subject = String(firestoreValueToJs_(fields.subject) || 'פנייה לאתר').trim();
      const emailSubject = /^re\s*:/i.test(subject) ? subject : 'Re: ' + subject;
      const senderName = String(firestoreValueToJs_(fields.senderName) || '').trim();
      const originalMessage = String(firestoreValueToJs_(fields.content) || '').trim();
      const plainBody = replyText
        + '\n\n--- הודעה מקורית ---\n'
        + (senderName ? 'מאת: ' + senderName + '\n' : '')
        + 'נושא: ' + subject + '\n\n'
        + originalMessage;
      const htmlBody = '<div dir="rtl" style="font-family:Arial,sans-serif;white-space:pre-wrap">'
        + escapeHtml_(replyText).replace(/\n/g, '<br>')
        + '<hr style="border:0;border-top:1px solid #ddd;margin:24px 0">'
        + '<div style="color:#666;font-size:13px"><strong>ההודעה המקורית</strong>'
        + (senderName ? '<br>מאת: ' + escapeHtml_(senderName) : '')
        + '<br>נושא: ' + escapeHtml_(subject) + '<br><br>'
        + escapeHtml_(originalMessage).replace(/\n/g, '<br>') + '</div></div>';
      GmailApp.sendEmail(recipient, emailSubject, plainBody, {
        htmlBody: htmlBody,
        name: WEDDING_EMAIL_SENDER_NAME,
        ...getFeedbackReplyOptions_(idToken, manager.email),
      });
      cache.put(cacheKey, 'sent', EMAIL_CACHE_TTL_SECONDS);
      return { ok: true, sent: true };
    } catch (error) {
      cache.remove(cacheKey);
      throw error;
    }
  } finally {
    lock.releaseLock();
  }
}

function sendTestWeddingEmail_(parameters) {
  const weddingId = String(parameters.weddingId || '');
  const requestId = String(parameters.requestId || '');
  const idToken = String(parameters.idToken || '');
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(weddingId)
      || !/^[A-Za-z0-9_-]{1,100}$/.test(requestId)
      || idToken.length < 100
      || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }

  const manager = authenticateFeedbackManager_(idToken);
  if (!manager) return { ok: false, error: 'unauthorized' };

  const document = getWeddingDocument_(weddingId, idToken);
  if (!document) return { ok: false, error: 'wedding_not_found' };
  const wedding = firestoreFieldsToObject_(document.fields || {});
  wedding.id = weddingId;
  if (!wedding.groomName || !wedding.brideName || !wedding.dateGregorian) {
    return { ok: false, error: 'invalid_wedding' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'test_email_' + requestId;
  try {
    const cachedStatus = cache.get(cacheKey);
    if (cachedStatus === 'sent') return { ok: true, sent: true, alreadySent: true };
    if (cachedStatus === 'sending') return { ok: false, error: 'test_in_progress' };
    cache.put(cacheKey, 'sending', 300);

    try {
      const emailContent = makeWeddingEmailContent_(
        getWeddingGroupNames_(wedding.groupIds || [], getWeddingGroups_()).join(', ') || 'לא שויך לקבוצה',
        wedding.dateGregorian,
        [wedding],
        '',
        true
      );
      GmailApp.sendEmail(
        manager.email,
        emailContent.subject,
        emailContent.textBody,
        {
          htmlBody: emailContent.htmlBody,
          attachments: emailContent.attachments,
          name: WEDDING_EMAIL_SENDER_NAME,
          ...getFeedbackReplyOptions_(idToken, manager.email),
        }
      );
      cache.put(cacheKey, 'sent', EMAIL_CACHE_TTL_SECONDS);
      return { ok: true, sent: true };
    } catch (error) {
      cache.remove(cacheKey);
      throw error;
    }
  } finally {
    lock.releaseLock();
  }
}

function sendTestMonthlyCalendarEmail_(parameters) {
  const requestId = String(parameters.requestId || '');
  const idToken = String(parameters.idToken || '');
  const monthKey = String(parameters.monthKey || '');
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(requestId)
      || !/^\d{4}-\d{2}$/.test(monthKey)
      || idToken.length < 100
      || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }
  if (monthKey !== Utilities.formatDate(new Date(), ISRAEL_TIME_ZONE, 'yyyy-MM')) {
    return { ok: false, error: 'invalid_request' };
  }

  const manager = authenticateFeedbackManager_(idToken);
  if (!manager) return { ok: false, error: 'unauthorized' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'test_monthly_email_' + requestId;
  try {
    const cachedStatus = cache.get(cacheKey);
    if (cachedStatus === 'sent') return { ok: true, sent: true, alreadySent: true };
    if (cachedStatus === 'sending') return { ok: false, error: 'test_in_progress' };
    cache.put(cacheKey, 'sending', 300);

    try {
      const storedImage = storeMonthlyCalendarImage_(parameters, monthKey);
      if (!storedImage.ok) {
        cache.remove(cacheKey);
        return storedImage;
      }
      const calendar = buildMonthlyCalendar_(monthKey);
      const emailContent = buildMonthlyCalendarEmailContent_(calendar, '', true);
      const weddingPdfFile = createMonthlyWeddingPdfFile_(calendar);
      GmailApp.sendEmail(
        manager.email,
        emailContent.subject,
        emailContent.textBody,
        {
          htmlBody: emailContent.htmlBody,
          attachments: [
            storedImage.file.getBlob().setName(storedImage.fileName),
            weddingPdfFile,
          ],
          name: WEDDING_EMAIL_SENDER_NAME,
          ...getFeedbackReplyOptions_(idToken, manager.email),
        }
      );
      cache.put(cacheKey, 'sent', EMAIL_CACHE_TTL_SECONDS);
      return { ok: true, sent: true };
    } catch (error) {
      cache.remove(cacheKey);
      throw error;
    }
  } finally {
    lock.releaseLock();
  }
}

function authenticateFeedbackManager_(idToken) {
  return authenticateManager_(idToken, ['מנהל תוכן']);
}

function authenticateWeddingManager_(idToken) {
  return authenticateManager_(idToken, ['מנהל תוכן', 'אחראי עדכונים']);
}

function authenticateManager_(idToken, allowedRoles) {
  const lookup = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(FIREBASE_API_KEY),
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true,
    }
  );
  if (lookup.getResponseCode() < 200 || lookup.getResponseCode() >= 300) return null;

  const users = JSON.parse(lookup.getContentText()).users || [];
  const user = users[0];
  if (!user || user.disabled || user.emailVerified !== true || typeof user.email !== 'string') return null;
  const email = user.email.trim().toLowerCase();
  if (OWNER_EMAILS.has(email)) return { email: email };

  const adminUrl = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/admins/' + encodeURIComponent(email);
  const adminResponse = UrlFetchApp.fetch(adminUrl, {
    headers: { Authorization: 'Bearer ' + idToken },
    muteHttpExceptions: true,
  });
  if (adminResponse.getResponseCode() < 200 || adminResponse.getResponseCode() >= 300) return null;
  const admin = JSON.parse(adminResponse.getContentText());
  const role = admin.fields && admin.fields.role
    ? firestoreValueToJs_(admin.fields.role)
    : '';
  return allowedRoles.indexOf(role) !== -1 ? { email: email } : null;
}

function sendAdminInvitation_(parameters) {
  const email = String(parameters.email || '').trim().toLowerCase();
  const idToken = String(parameters.idToken || '');
  if (!isValidEmail_(email) || idToken.length < 100 || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }

  const manager = authenticateManager_(idToken, ['מנהל תוכן']);
  if (!manager || !OWNER_EMAILS.has(manager.email)) return { ok: false, error: 'unauthorized' };

  const adminDocument = getAdminDocument_(email, idToken);
  if (!adminDocument) return { ok: false, error: 'admin_not_found' };
  const admin = firestoreFieldsToObject_(adminDocument.fields || {});
  if (String(admin.email || '').trim().toLowerCase() !== email
      || !String(admin.fullName || '').trim()
      || !['מנהל תוכן', 'אחראי עדכונים'].includes(admin.role)) {
    return { ok: false, error: 'admin_not_found' };
  }

  const fullName = String(admin.fullName).trim();
  const roleLabel = String(admin.role);
  const adminUrl = WEDDING_EMAIL_SITE_URL + '/?tab=admin';
  const subject = 'הזמנה לניהול אתר שמחות רנה של תורה';
  const textBody = 'שלום ' + fullName + ',\n\n'
    + 'שמחים להזמין אותך להצטרף לצוות ניהול אתר השמחות של ישיבת רנה של תורה בכרמיאל.\n'
    + 'הוגדרת במערכת בתפקיד: ' + roleLabel + '.\n\n'
    + 'לכניסה לניהול האתר: ' + adminUrl + '\n'
    + 'למעבר לאתר: ' + WEDDING_EMAIL_SITE_URL + '\n\n'
    + 'בכניסה לניהול יש להתחבר באמצעות חשבון Google של כתובת הדוא״ל שאליה נשלחה ההזמנה.\n'
    + 'בברכה,\nצוות ישיבת רנה של תורה';
  const htmlBody = '<div dir="rtl" style="max-width:620px;margin:0 auto;background:#fffcf5;'
    + 'font-family:Arial,sans-serif;color:#292524;line-height:1.8;border:1px solid #e7e5e4;'
    + 'border-radius:20px;overflow:hidden">'
    + '<div style="padding:28px 24px;text-align:center;background:linear-gradient(135deg,#78350f,#451a03);'
    + 'color:#fff"><div style="font-size:13px;color:#fde68a">ישיבת רנה של תורה · כרמיאל</div>'
    + '<h1 style="font-size:25px;margin:8px 0 0">ברוכים הבאים לצוות הניהול</h1></div>'
    + '<div style="padding:26px"><p>שלום ' + escapeHtml_(fullName) + ',</p>'
    + '<p>שמחים להזמין אותך להצטרף לצוות ניהול אתר השמחות של הישיבה. '
    + 'הוגדרת במערכת בתפקיד <strong style="color:#78350f">'
    + escapeHtml_(roleLabel) + '</strong>.</p>'
    + '<p>כדי להיכנס, השתמש/י בחשבון Google של כתובת הדוא״ל שאליה נשלחה ההזמנה.</p>'
    + '<div style="text-align:center;margin:26px 0 14px"><a href="' + escapeHtml_(adminUrl)
    + '" style="display:inline-block;padding:13px 26px;border-radius:999px;background:#92400e;'
    + 'color:#fff;text-decoration:none;font-weight:bold">כניסה לניהול האתר</a></div>'
    + '<div style="text-align:center;margin-bottom:20px"><a href="'
    + escapeHtml_(WEDDING_EMAIL_SITE_URL)
    + '" style="display:inline-block;padding:10px 22px;border-radius:999px;border:1px solid #92400e;'
    + 'color:#78350f;text-decoration:none;font-weight:bold">מעבר לאתר</a></div>'
    + '<p style="font-size:13px;color:#78716c;border-top:1px solid #e7e5e4;padding-top:16px">'
    + 'אם לא ציפית לקבל הזמנה זו, אפשר להתעלם מההודעה.</p>'
    + '<p style="margin-bottom:0">בברכה,<br>צוות ישיבת רנה של תורה</p></div></div>';

  GmailApp.sendEmail(email, subject, textBody, {
    htmlBody: htmlBody,
    name: WEDDING_EMAIL_SENDER_NAME,
    replyTo: manager.email,
  });
  return { ok: true, sent: true };
}

function getAdminDocument_(email, idToken) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/admins/' + encodeURIComponent(email);
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + idToken },
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() === 404) return null;
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    throw new Error('Could not read admin document. HTTP ' + response.getResponseCode());
  }
  return JSON.parse(response.getContentText());
}

function getConfiguredFeedbackReplyEmail_(idToken, fallbackEmail) {
  try {
    const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
      + '/databases/(default)/documents/config/general';
    const token = idToken || ScriptApp.getOAuthToken();
    const response = UrlFetchApp.fetch(url, {
      headers: { Authorization: 'Bearer ' + token },
      muteHttpExceptions: true,
    });
    if (response.getResponseCode() >= 200 && response.getResponseCode() < 300) {
      const document = JSON.parse(response.getContentText());
      const configuredEmail = String(
        firestoreValueToJs_(document.fields && document.fields.feedbackReplyEmail)
      ).trim().toLowerCase();
      if (isValidEmail_(configuredEmail)) return configuredEmail;
    }
    console.error('Could not read configured feedback reply email. HTTP '
      + response.getResponseCode());
  } catch (error) {
    console.error('Could not read configured feedback reply email: ' + error.message);
  }
  return fallbackEmail && isValidEmail_(fallbackEmail) ? fallbackEmail : '';
}

function getFeedbackReplyOptions_(idToken, fallbackEmail) {
  const replyTo = getConfiguredFeedbackReplyEmail_(idToken, fallbackEmail);
  return replyTo ? { replyTo: replyTo } : {};
}

function storeWeddingCardImage_(parameters) {
  const weddingId = String(parameters.weddingId || '');
  const idToken = String(parameters.idToken || '');
  const pngData = String(parameters.pngData || '');
  const revision = String(parameters.revision || '');
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(weddingId)
      || !/^[A-Za-z0-9_-]{1,100}$/.test(revision)
      || idToken.length < 100
      || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }
  if (!authenticateWeddingManager_(idToken)) return { ok: false, error: 'unauthorized' };

  const match = pngData.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[1].length > 8000000 || match[1].indexOf('iVBORw0KGgo') !== 0) {
    return { ok: false, error: 'invalid_image' };
  }
  const bytes = Utilities.base64Decode(match[1]);
  if (bytes.length < 8) return { ok: false, error: 'invalid_image' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const folder = getWeddingCardImagesFolder_(true);
    const fileName = weddingCardImageFileName_(weddingId);
    const newFile = folder.createFile(Utilities.newBlob(bytes, 'image/png', fileName));
    newFile.setDescription(revision);
    const oldFiles = folder.getFilesByName(fileName);
    while (oldFiles.hasNext()) {
      const oldFile = oldFiles.next();
      if (oldFile.getId() !== newFile.getId()) oldFile.setTrashed(true);
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function weddingCardImageStatus_(parameters) {
  const weddingId = String(parameters.weddingId || '');
  const idToken = String(parameters.idToken || '');
  const revision = String(parameters.revision || '');
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(weddingId)
      || !/^[A-Za-z0-9_-]{1,100}$/.test(revision)
      || idToken.length < 100
      || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }
  if (!authenticateWeddingManager_(idToken)) return { ok: false, error: 'unauthorized' };
  const imageFile = getWeddingCardImageFile_(weddingId);
  return { ok: true, hasCardImage: !!imageFile && imageFile.getDescription() === revision };
}

function deleteWeddingCardImage_(parameters) {
  const weddingId = String(parameters.weddingId || '');
  const idToken = String(parameters.idToken || '');
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(weddingId) || idToken.length < 100 || idToken.length > 5000) {
    return { ok: false, error: 'invalid_request' };
  }
  if (!authenticateWeddingManager_(idToken)) return { ok: false, error: 'unauthorized' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return { ok: true, deleted: trashWeddingCardImage_(weddingId) };
  } finally {
    lock.releaseLock();
  }
}

function getWeddingCardImagesFolder_(createIfMissing) {
  const properties = PropertiesService.getScriptProperties();
  const folderId = properties.getProperty(WEDDING_CARD_IMAGE_FOLDER_PROPERTY);
  if (folderId) return DriveApp.getFolderById(folderId);
  if (!createIfMissing) return null;

  const folder = DriveApp.createFolder('תמונות כרטיסיות חתונה');
  properties.setProperty(WEDDING_CARD_IMAGE_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function getMonthlyCalendarImagesFolder_(createIfMissing) {
  const properties = PropertiesService.getScriptProperties();
  const folderId = properties.getProperty(MONTHLY_CALENDAR_IMAGE_FOLDER_PROPERTY);
  if (folderId) return DriveApp.getFolderById(folderId);
  if (!createIfMissing) return null;

  const folder = DriveApp.createFolder('תמונות לוחות חודשיים');
  properties.setProperty(MONTHLY_CALENDAR_IMAGE_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function monthlyCalendarImageFileName_(monthKey) {
  const monthNames = [
    'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
    'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר',
  ];
  const year = monthKey.slice(0, 4);
  const month = Number(monthKey.slice(5, 7));
  if (!/^\d{4}-\d{2}$/.test(monthKey) || month < 1 || month > 12) {
    throw new Error('Invalid monthly calendar image month.');
  }
  return 'לוח השמחות - ' + monthNames[month - 1] + ' ' + year + '.png';
}

function getMonthlyCalendarImageFile_(monthKey) {
  const folder = getMonthlyCalendarImagesFolder_(false);
  if (!folder) return null;
  const files = folder.getFilesByName(monthlyCalendarImageFileName_(monthKey));
  let latest = null;
  while (files.hasNext()) {
    const file = files.next();
    if (!latest || file.getLastUpdated().getTime() > latest.getLastUpdated().getTime()) {
      latest = file;
    }
  }
  return latest;
}

function storeMonthlyCalendarImage_(parameters, monthKey) {
  const pngData = String(parameters.pngData || '');
  const match = pngData.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[1].length > 8000000 || match[1].indexOf('iVBORw0KGgo') !== 0) {
    return { ok: false, error: 'invalid_image' };
  }
  const bytes = Utilities.base64Decode(match[1]);
  if (bytes.length < 8) return { ok: false, error: 'invalid_image' };

  const fileName = monthlyCalendarImageFileName_(monthKey);
  const folder = getMonthlyCalendarImagesFolder_(true);
  const newFile = folder.createFile(Utilities.newBlob(bytes, 'image/png', fileName));
  newFile.setDescription(monthKey);
  const oldFiles = folder.getFilesByName(fileName);
  while (oldFiles.hasNext()) {
    const oldFile = oldFiles.next();
    if (oldFile.getId() !== newFile.getId()) oldFile.setTrashed(true);
  }
  return { ok: true, file: newFile, fileName: fileName };
}

function getWeddingCardImageFile_(weddingId) {
  const folder = getWeddingCardImagesFolder_(false);
  if (!folder) return null;
  const files = folder.getFilesByName(weddingCardImageFileName_(weddingId));
  let latest = null;
  while (files.hasNext()) {
    const file = files.next();
    if (!latest || file.getLastUpdated().getTime() > latest.getLastUpdated().getTime()) latest = file;
  }
  return latest;
}

function trashWeddingCardImage_(weddingId) {
  const folder = getWeddingCardImagesFolder_(false);
  if (!folder) return false;
  const files = folder.getFilesByName(weddingCardImageFileName_(weddingId));
  let deleted = false;
  while (files.hasNext()) {
    files.next().setTrashed(true);
    deleted = true;
  }
  return deleted;
}

function permanentlyDeleteWeddingCardImages_(weddingId) {
  const folder = getWeddingCardImagesFolder_(false);
  if (!folder) return false;
  const files = folder.getFilesByName(weddingCardImageFileName_(weddingId));
  let deleted = false;
  while (files.hasNext()) {
    const file = files.next();
    const response = UrlFetchApp.fetch(
      'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(file.getId()),
      {
        method: 'delete',
        headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
        muteHttpExceptions: true,
      }
    );
    const status = response.getResponseCode();
    if (status === 403) {
      throw new Error('Permanent Drive deletion was denied. Enable the Drive API and verify its authorization.');
    }
    if (status !== 404 && (status < 200 || status >= 300)) {
      throw new Error('Permanent wedding card image deletion failed. HTTP ' + status);
    }
    deleted = true;
  }
  return deleted;
}

function weddingCardImageFileName_(weddingId) {
  return 'wedding-card-' + weddingId + '.png';
}

function weddingCardImageAttachmentName_(wedding) {
  const groom = String(wedding.groomName || 'חתן').trim().replace(/\s+/g, '_');
  const bride = String(wedding.brideName || 'כלה').trim().replace(/\s+/g, '_');
  return 'כרטיסיית_שמחה_' + groom + '_עבג_' + bride + '.png';
}

function getFeedbackDocument_(feedbackId, idToken) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/feedback/' + encodeURIComponent(feedbackId);
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + idToken },
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    throw new Error('Could not read feedback document. HTTP ' + response.getResponseCode());
  }
  return JSON.parse(response.getContentText());
}

function getWeddingDocument_(weddingId, idToken) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/weddings/' + encodeURIComponent(weddingId);
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + idToken },
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() === 404) return null;
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    throw new Error('Could not read wedding document. HTTP ' + response.getResponseCode());
  }
  return JSON.parse(response.getContentText());
}

function unsubscribeById_(subscriberId, token) {
  if (!/^[a-f0-9]{64}$/.test(String(subscriberId || '')) || !/^[a-f0-9]{64}$/.test(String(token || ''))) {
    return false;
  }
  const sheet = getSubscriberSpreadsheet_().getSheetByName(SUBSCRIBERS_SHEET);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const values = sheet.getDataRange().getValues();
    for (let index = 1; index < values.length; index += 1) {
      const row = values[index];
      if (row[0] !== subscriberId || row[3] !== 'פעיל' || row[5] !== token) continue;
      sheet.deleteRow(index + 1);
      CacheService.getScriptCache().remove('subscribe_' + subscriberId);
      return true;
    }
    return false;
  } finally {
    lock.releaseLock();
  }
}

function unsubscribeConfirmationPage_(parameters) {
  const subscriberId = String(parameters.subscriberId || '');
  const token = String(parameters.token || '');
  if (!/^[a-f0-9]{64}$/.test(subscriberId) || !/^[a-f0-9]{64}$/.test(token)) {
    return HtmlService.createHtmlOutput('קישור ההסרה אינו תקין.');
  }
  const actionUrl = ScriptApp.getService().getUrl();
  const html = '<div dir="rtl" style="font-family:Arial,sans-serif;text-align:center;margin:3rem">'
    + '<h1>הסרת עדכוני חתונות במייל</h1><p>לא יישלחו אליך עוד כרטיסיות חתונה.</p>'
    + '<form method="post" action="' + escapeHtml_(actionUrl) + '">'
    + '<input type="hidden" name="action" value="confirmUnsubscribe">'
    + '<input type="hidden" name="subscriberId" value="' + escapeHtml_(subscriberId) + '">'
    + '<input type="hidden" name="token" value="' + escapeHtml_(token) + '">'
    + '<button type="submit" style="border:0;border-radius:8px;background:#92400e;color:white;padding:12px 20px;font-size:16px;cursor:pointer">אישור הסרת ההרשמה</button></form></div>';
  return HtmlService.createHtmlOutput(html);
}

function sendWeddingEmails() {
  const spreadsheet = getSubscriberSpreadsheet_();
  const groups = getWeddingGroups_();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const now = new Date();
    const time = Utilities.formatDate(now, ISRAEL_TIME_ZONE, 'HH:mm');
    const date = Utilities.formatDate(now, ISRAEL_TIME_ZONE, 'yyyy-MM-dd');
    const tomorrow = shiftIsraelDate_(date, 1);
    const dayAfterTomorrow = shiftIsraelDate_(date, 2);
    const weddingsToday = getWeddingsForDate_(date);
    const weddingsTomorrow = getWeddingsForDate_(tomorrow);
    const weddingsDayAfterTomorrow = getWeddingsForDate_(dayAfterTomorrow);
    const deliveryDates = [
      { date: date, weddings: weddingsToday },
      { date: tomorrow, weddings: weddingsTomorrow },
      { date: dayAfterTomorrow, weddings: weddingsDayAfterTomorrow },
    ];

    const subscribers = spreadsheet.getSheetByName(SUBSCRIBERS_SHEET).getDataRange().getValues();
    const deliveryProperties = PropertiesService.getScriptProperties();
    pruneWeddingDeliveryState_(deliveryProperties, date);
    const cardAttachmentCache = {};
    let sentThisRun = 0;

    for (let index = 1; index < subscribers.length && sentThisRun < 30; index += 1) {
      const row = subscribers[index];
      const subscriberId = String(row[0] || '');
      const email = String(row[1] || '');
      const shiurim = getStoredShiurim_(row[2], groups);
      const token = String(row[5] || '');
      if (row[3] !== 'פעיל' || !email || !token) continue;

      const deliveryDay = getStoredDeliveryDay_(row[8]);
      const deliveryOffset = getDeliveryDayOffset_(deliveryDay);
      const deliveryHour = getStoredDeliveryHour_(row[9]) + ':00';
      const dueDates = deliveryDates.filter(function (candidate) {
        const scheduledDate = shiftIsraelDate_(candidate.date, -deliveryOffset);
        return date >= scheduledDate
          && date <= candidate.date
          && (date !== scheduledDate || time >= deliveryHour);
      });

      for (let dueIndex = 0; dueIndex < dueDates.length && sentThisRun < 30; dueIndex += 1) {
        const due = dueDates[dueIndex];
        const deliveryKey = weddingDeliveryPropertyKey_(WEDDING_DELIVERY_PROPERTY_PREFIX, due.date, subscriberId);
        if (hasWeddingDelivery_(deliveryProperties, deliveryKey)) continue;
        const matchingWeddings = due.weddings.filter(function (wedding) {
          const weddingGroupIds = Array.isArray(wedding.groupIds) ? wedding.groupIds : [];
          return shiurim.some(function (groupId) {
            return weddingGroupIds.indexOf(groupId) !== -1;
          });
        });
        if (!matchingWeddings.length) continue;

        try {
          sendWeddingEmail_(
            email,
            getWeddingGroupNames_(shiurim, groups).join(', '),
            due.date,
            matchingWeddings,
            subscriberId,
            token,
            cardAttachmentCache
          );
          deliveryProperties.setProperty(deliveryKey, 'sent');
          sentThisRun += 1;
        } catch (error) {
          throw new Error('Wedding email send failed.');
        }
      }
    }

    sendMonthlyCalendarEmails_(now, subscribers);
    cleanupDeliveredWeddingCardImages_(date, weddingsToday, subscribers, deliveryProperties, groups);
    cleanupDeliveredWeddingCardImages_(tomorrow, weddingsTomorrow, subscribers, deliveryProperties, groups);
    cleanupDeliveredWeddingCardImages_(dayAfterTomorrow, weddingsDayAfterTomorrow, subscribers, deliveryProperties, groups);
  } finally {
    lock.releaseLock();
  }
}

function sendMonthlyCalendarEmails_(now, subscribers) {
  const today = Utilities.formatDate(now, ISRAEL_TIME_ZONE, 'yyyy-MM-dd');
  if (Number(today.slice(-2)) > 7) return;

  const monthKey = today.slice(0, 7);
  const properties = PropertiesService.getScriptProperties();
  const pendingSubscribers = subscribers.slice(1).filter(function (row) {
    const subscriberId = String(row[0] || '');
    const email = String(row[1] || '').trim().toLowerCase();
    const token = String(row[5] || '');
    return row[3] === 'פעיל'
      && isValidEmail_(email)
      && /^[a-f0-9]{64}$/.test(subscriberId)
      && /^[a-f0-9]{64}$/.test(token)
      && !properties.getProperty('monthly_calendar_sent_' + monthKey + '_' + subscriberId);
  });
  if (!pendingSubscribers.length) return;

  const quota = MailApp.getRemainingDailyQuota();
  if (quota <= 0) return;
  const calendarImageFile = getMonthlyCalendarImageFile_(monthKey);
  const missingImageLogKey = 'monthly_calendar_screenshot_missing_logged_' + monthKey;
  if (!calendarImageFile) {
    if (!properties.getProperty(missingImageLogKey)) {
      console.warn('Monthly calendar screenshot is missing; subscriber delivery is deferred for '
        + monthKey + '.');
      properties.setProperty(missingImageLogKey, 'true');
    }
    return;
  }
  properties.deleteProperty(missingImageLogKey);
  const calendar = buildMonthlyCalendar_(monthKey, now);
  const weddingPdfFile = createMonthlyWeddingPdfFile_(calendar);
  let sentThisRun = 0;

  for (let index = 0; index < pendingSubscribers.length && sentThisRun < 30; index += 1) {
    const row = pendingSubscribers[index];
    const subscriberId = String(row[0] || '');
    const email = String(row[1] || '').trim().toLowerCase();
    const token = String(row[5] || '');
    if (row[3] !== 'פעיל' || !isValidEmail_(email)
        || !/^[a-f0-9]{64}$/.test(subscriberId)
        || !/^[a-f0-9]{64}$/.test(token)) continue;

    const deliveryKey = 'monthly_calendar_sent_' + monthKey + '_' + subscriberId;
    if (properties.getProperty(deliveryKey)) continue;
    if (sentThisRun >= quota) break;

    try {
      sendMonthlyCalendarEmail_(
        email,
        subscriberId,
        token,
        calendar,
        calendarImageFile,
        weddingPdfFile
      );
      properties.setProperty(deliveryKey, 'sent');
      sentThisRun += 1;
    } catch (error) {
      console.error('Monthly calendar email delivery failed for subscriber '
        + sha256Hex_(email) + '.', error);
    }
  }

  const keepFromMonth = Utilities.formatDate(
    new Date(Date.UTC(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 2, 1)),
    'UTC',
    'yyyy-MM'
  );
  const allProperties = properties.getProperties();
  Object.keys(allProperties).forEach(function (key) {
    const match = key.match(/^monthly_calendar_sent_(\d{4}-\d{2})_[a-f0-9]{64}$/);
    if (match && match[1] < keepFromMonth) properties.deleteProperty(key);
  });
}

function buildMonthlyCalendar_(monthKey, now) {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const currentDate = now || new Date();
  const today = Utilities.formatDate(currentDate, ISRAEL_TIME_ZONE, 'yyyy-MM-dd');
  const updatedDate = formatJewishAndGregorianDate_(today);
  const monthNames = [
    'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
    'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר',
  ];
  const itemsByDate = Object.create(null);
  const weddings = getPublicCalendarDocuments_('weddings');
  const events = getPublicCalendarDocuments_('events');
  const blockedDates = getPublicCalendarDocuments_('blockedDates');

  weddings.forEach(function (wedding) {
    if (String(wedding.dateGregorian || '').slice(0, 7) !== monthKey) return;
    const names = [wedding.groomName || 'החתן', wedding.brideName || 'הכלה'].join(' עב״ג ');
    const details = [wedding.dateHebrew, wedding.hallName, wedding.city, wedding.receptionTime]
      .filter(Boolean).join(' · ');
    addCalendarItem_(itemsByDate, wedding.dateGregorian, names, details);
  });
  events.forEach(function (event) {
    if (String(event.dateGregorian || '').slice(0, 7) !== monthKey) return;
    const details = [event.dateHebrew, event.time, event.location].filter(Boolean).join(' · ');
    addCalendarItem_(itemsByDate, event.dateGregorian, event.title || 'שמחה', details);
  });
  blockedDates.forEach(function (blockedDate) {
    if (String(blockedDate.dateGregorian || '').slice(0, 7) !== monthKey) return;
    const details = [blockedDate.dateHebrew, blockedDate.note].filter(Boolean).join(' · ');
    addCalendarItem_(itemsByDate, blockedDate.dateGregorian, blockedDate.title || 'יום חסום', details);
  });

  const monthDate = new Date(Date.UTC(year, month - 1, 15, 12));
  const hebrewMonth = formatHebrewCalendarMonth_(monthDate);
  const monthLabel = hebrewMonth;
  const title = 'לוח השמחות לחודש ' + monthLabel;
  const weddingTable = buildMonthlyWeddingTable_(weddings, today);
  const monthlyWeddingTable = weddingTable
    .filter(function (row) { return row.dateGregorian.slice(0, 7) === monthKey; })
    .map(function (row) { return Object.assign({}, row); });
  mergeWeddingTableParashot_(weddingTable);
  mergeWeddingTableParashot_(monthlyWeddingTable);
  const textItems = Object.keys(itemsByDate).sort().map(function (dateIso) {
    const labels = itemsByDate[dateIso].map(function (item) {
      return '- ' + item.title + (item.details ? ' (' + item.details + ')' : '');
    });
    const dateLabel = formatJewishAndGregorianDate_(dateIso);
    return dateLabel.hebrew + ' (' + dateLabel.gregorian + ')\n' + labels.join('\n');
  }).join('\n\n');

  return {
    title: title,
    text: textItems || 'בחודש זה לא מופיעים שמחות ואירועים בלוח.',
    monthLabel: monthLabel,
    weddingTable: weddingTable,
    monthlyWeddingTable: monthlyWeddingTable,
    updatedDateLabel: updatedDate.label,
    updatedDateIso: today,
  };
}

function buildMonthlyWeddingTable_(weddings, today) {
  const upcomingWeddings = weddings.filter(function (wedding) {
    return String(wedding.dateGregorian || '') >= today;
  }).sort(function (first, second) {
    return String(first.dateGregorian || '').localeCompare(String(second.dateGregorian || ''));
  });
  if (!upcomingWeddings.length) return [];

  const labels = getWeddingLabels_();
  const startDate = today;
  const latestWeddingDate = String(upcomingWeddings[upcomingWeddings.length - 1].dateGregorian);
  const endDate = new Date(latestWeddingDate + 'T12:00:00Z');
  endDate.setUTCDate(endDate.getUTCDate() + ((6 - endDate.getUTCDay() + 7) % 7));
  const endDateIso = Utilities.formatDate(endDate, 'UTC', 'yyyy-MM-dd');
  const url = 'https://www.hebcal.com/hebcal?v=1&cfg=json'
    + '&start=' + encodeURIComponent(startDate)
    + '&end=' + encodeURIComponent(endDateIso)
    + '&i=on&s=on&maj=on&leyning=off&lg=h';
  const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    throw new Error('Hebcal parasha request failed with HTTP ' + status + '.');
  }

  const hebcalResult = JSON.parse(response.getContentText());
  const parashotByShabbat = Object.create(null);
  (hebcalResult.items || []).forEach(function (item) {
    if (!item.date) return;
    const date = new Date(item.date + 'T12:00:00Z');
    if (date.getUTCDay() !== 6) return;
    if (item.category !== 'parashat' && item.category !== 'holiday') return;

    const sourceName = String(item.hebrew || item.title || '')
      .replace(/[\u0591-\u05C7]/g, '')
      .replace(/^פרשת\s*/, '')
      .trim();
    if (sourceName && (item.category === 'parashat' || !parashotByShabbat[item.date])) {
      parashotByShabbat[item.date] = sourceName;
    }
  });

  const rows = upcomingWeddings.map(function (wedding) {
    const dateIso = String(wedding.dateGregorian || '');
    const shabbat = new Date(dateIso + 'T12:00:00Z');
    shabbat.setUTCDate(shabbat.getUTCDate() + ((6 - shabbat.getUTCDay() + 7) % 7));
    const shabbatIso = Utilities.formatDate(shabbat, 'UTC', 'yyyy-MM-dd');
    const parasha = parashotByShabbat[shabbatIso];
    if (!parasha) {
      throw new Error('Hebcal did not return a Torah reading for ' + shabbatIso + '.');
    }
    const labelNames = (Array.isArray(wedding.weddingLabelIds) ? wedding.weddingLabelIds : [])
      .map(function (labelId) {
        const label = labels.find(function (item) { return item.id === labelId; });
        return label ? String(label.name || '').trim() : '';
      })
      .filter(Boolean);
    const cycle = String(wedding.groomCycle || wedding.groomShiur || '').trim();
    const cycleWithLabels = [cycle, labelNames.length ? '(' + labelNames.join(', ') + ')' : '']
      .filter(Boolean).join(' ');
    return {
      parasha: parasha,
      date: [wedding.dayOfWeekHebrew, wedding.dateHebrew].filter(Boolean).join(', ')
        || formatJewishAndGregorianDate_(dateIso).hebrew,
      dateGregorian: dateIso,
      groom: [wedding.groomTitle, wedding.groomName].filter(Boolean).join(' '),
      cycle: cycleWithLabels,
      hall: wedding.hallName || '',
      rowspan: 1,
    };
  });

  return rows;
}

function mergeWeddingTableParashot_(rows) {
  for (let start = 0; start < rows.length;) {
    let end = start;
    while (end + 1 < rows.length && rows[end + 1].parasha === rows[start].parasha) {
      end += 1;
    }
    rows[start].rowspan = end - start + 1;
    for (let index = start + 1; index <= end; index += 1) {
      rows[index].parasha = '';
    }
    start = end + 1;
  }
}

function addCalendarItem_(itemsByDate, dateIso, title, details) {
  if (!itemsByDate[dateIso]) itemsByDate[dateIso] = [];
  itemsByDate[dateIso].push({ title: String(title || ''), details: String(details || '') });
}

function getPublicCalendarDocuments_(collectionName) {
  const apiBase = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/' + collectionName;
  const documents = [];
  let pageToken = '';
  do {
    const query = '?key=' + encodeURIComponent(FIREBASE_API_KEY)
      + '&pageSize=1000'
      + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const response = UrlFetchApp.fetch(apiBase + query, { muteHttpExceptions: true });
    const status = response.getResponseCode();
    if (status < 200 || status >= 300) {
      throw new Error('Firestore calendar request failed for ' + collectionName
        + ' with HTTP ' + status + '.');
    }
    const result = JSON.parse(response.getContentText());
    (result.documents || []).forEach(function (document) {
      const item = firestoreFieldsToObject_(document.fields || {});
      item.id = document.name.split('/').pop();
      documents.push(item);
    });
    pageToken = result.nextPageToken || '';
  } while (pageToken);
  return documents;
}

function getWeddingLabels_() {
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/config/labels?key=' + encodeURIComponent(FIREBASE_API_KEY);
  const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const status = response.getResponseCode();
  if (status === 404) return [];
  if (status < 200 || status >= 300) {
    throw new Error('Firestore wedding-label request failed with HTTP ' + status + '.');
  }
  const document = JSON.parse(response.getContentText());
  const config = firestoreFieldsToObject_(document.fields || {});
  return Array.isArray(config.labels) ? config.labels : [];
}

function formatJewishAndGregorianDate_(dateIso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    throw new Error('Invalid calendar date: ' + dateIso);
  }
  const date = new Date(dateIso + 'T12:00:00Z');
  const options = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: ISRAEL_TIME_ZONE,
  };
  const parts = new Intl.DateTimeFormat('he-IL-u-ca-hebrew', options).formatToParts(date);
  const dayPart = parts.find(function (part) { return part.type === 'day'; });
  const monthPart = parts.find(function (part) { return part.type === 'month'; });
  const yearPart = parts.find(function (part) { return part.type === 'year'; });
  if (!dayPart || !monthPart || !yearPart) {
    throw new Error('Could not format the Hebrew calendar date.');
  }
  const day = Number(dayPart.value);
  const year = Number(yearPart.value);
  if (!day || !year) throw new Error('Could not format the Hebrew calendar date.');
  const month = monthPart.value.startsWith('ב') && monthPart.value.length > 2
    ? monthPart.value.slice(1)
    : monthPart.value;
  const hebrew = numberToHebrewNumeral_(day) + ' ' + month + ' '
    + numberToHebrewNumeral_(year % 1000);
  const gregorian = new Intl.DateTimeFormat('he-IL', options).format(date);
  return {
    hebrew: hebrew,
    gregorian: gregorian,
    label: 'חתונות מעודכן לתאריך ' + hebrew + ' (' + gregorian + ')',
  };
}

function numberToHebrewNumeral_(number) {
  if (number === 15) return 'ט״ו';
  if (number === 16) return 'ט״ז';
  let remaining = number;
  let result = '';
  while (remaining >= 400) {
    result += 'ת';
    remaining -= 400;
  }
  if (remaining >= 300) {
    result += 'ש';
    remaining -= 300;
  } else if (remaining >= 200) {
    result += 'ר';
    remaining -= 200;
  } else if (remaining >= 100) {
    result += 'ק';
    remaining -= 100;
  }
  const tens = [
    [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'],
    [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'],
  ];
  for (let index = 0; index < tens.length; index += 1) {
    if (remaining >= tens[index][0]) {
      result += tens[index][1];
      remaining -= tens[index][0];
      break;
    }
  }
  const units = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
  result += units[remaining] || '';
  if (!result) throw new Error('Could not convert a number to Hebrew numerals.');
  return result.length > 1
    ? result.slice(0, -1) + '״' + result.slice(-1)
    : result + '׳';
}

function formatHebrewCalendarMonth_(date) {
  const parts = new Intl.DateTimeFormat('he-IL-u-ca-hebrew', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).formatToParts(date);
  const monthPart = parts.find(function (part) { return part.type === 'month'; });
  const yearPart = parts.find(function (part) { return part.type === 'year'; });
  if (!monthPart || !yearPart) throw new Error('Could not format the Hebrew calendar month.');
  const month = monthPart.value.startsWith('ב') && monthPart.value.length > 2
    ? monthPart.value.slice(1)
    : monthPart.value;
  return month + ' ' + numberToHebrewNumeral_(Number(yearPart.value) % 1000);
}

function sendMonthlyCalendarEmail_(
  email,
  subscriberId,
  token,
  calendar,
  calendarImageFile,
  weddingPdfFile
) {
  const unsubscribeUrl = makeUnsubscribeUrl_(subscriberId, token);
  const emailContent = buildMonthlyCalendarEmailContent_(calendar, unsubscribeUrl, false);
  GmailApp.sendEmail(email, emailContent.subject, emailContent.textBody, {
    htmlBody: emailContent.htmlBody,
    attachments: [
      calendarImageFile.getBlob().setName(calendarImageFile.getName()),
      weddingPdfFile,
    ],
    name: WEDDING_EMAIL_SENDER_NAME,
    ...getFeedbackReplyOptions_(null, ''),
  });
}

function createMonthlyWeddingPdfFile_(calendar) {
  const fileName = 'חתונות_קרובות_' + calendar.updatedDateIso + '.pdf';
  const spreadsheet = SpreadsheetApp.create('לוח חתונות ' + calendar.updatedDateIso);
  try {
    const sheet = spreadsheet.getSheets()[0];
    sheet.setName('חתונות');
    sheet.setRightToLeft(true);

    const headers = ['פרשה', 'תאריך', 'חתן', 'מחזור', 'אולם'];
    const weddingRows = calendar.weddingTable || [];
    const rows = weddingRows.map(function (row) {
      return [row.parasha, row.date, row.groom, row.cycle, row.hall];
    });
    const tableRows = rows.length ? rows : [['אין חתונות קרובות', '', '', '', '']];
    const tableHeaderRow = 6;
    const firstDataRow = tableHeaderRow + 1;
    const allRows = [headers].concat(tableRows);
    const logoResponse = UrlFetchApp.fetch(
      WEDDING_EMAIL_SITE_URL + '/assets/celebrations-logo.png',
      { muteHttpExceptions: true }
    );
    if (logoResponse.getResponseCode() !== 200
        || logoResponse.getBlob().getContentType() !== 'image/png') {
      throw new Error('Monthly wedding PDF logo could not be loaded.');
    }

    sheet.setRowHeights(1, 4, 25);
    const logo = sheet.insertImage(logoResponse.getBlob(), 3, 1);
    logo.setWidth(96);
    logo.setHeight(96);
    logo.setAnchorCellXOffset(62);
    logo.setAnchorCellYOffset(2);
    const titleRange = sheet.getRange(5, 1, 1, headers.length);
    titleRange.merge();
    titleRange.setValue(calendar.updatedDateLabel)
      .setFontFamily('Frank Ruhl Libre')
      .setFontSize(16)
      .setFontWeight('bold')
      .setFontColor('#2b1a08')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    sheet.setRowHeight(5, 36);

    sheet.getRange(tableHeaderRow, 1, allRows.length, headers.length).setValues(allRows);
    sheet.setFrozenRows(tableHeaderRow);
    sheet.getRange(tableHeaderRow, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#f5f5f4')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    sheet.getRange(tableHeaderRow, 1, allRows.length, headers.length)
      .setFontFamily('Frank Ruhl Libre')
      .setFontSize(11)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBorder(true, true, true, true, true, true, '#808080', SpreadsheetApp.BorderStyle.SOLID);

    weddingRows.forEach(function (row, index) {
      if (row.rowspan > 1) {
        sheet.getRange(firstDataRow + index, 1, row.rowspan, 1).merge();
      }
    });
    if (!weddingRows.length) {
      sheet.getRange(firstDataRow, 1, 1, headers.length).merge();
    }

    [82, 112, 220, 105, 130].forEach(function (width, index) {
      sheet.setColumnWidth(index + 1, width);
    });
    sheet.setRowHeight(tableHeaderRow, 32);
    sheet.autoResizeRows(firstDataRow, tableRows.length);

    const footerStartRow = tableHeaderRow + allRows.length + 1;
    const footerTitleRange = sheet.getRange(footerStartRow, 1, 1, headers.length);
    footerTitleRange.merge();
    footerTitleRange.setValue('הורד מלוח חתונות ושמחות ישיבת רנה של תורה - כרמיאל');
    const footerSiteRange = sheet.getRange(footerStartRow + 1, 1, 1, headers.length);
    footerSiteRange.merge();
    footerSiteRange.setValue('לכניסה לאתר חפשו בגוגל "חתונות רנה של תורה"');
    sheet.getRange(footerStartRow, 1, 2, headers.length)
      .setFontFamily('Frank Ruhl Libre')
      .setFontSize(9)
      .setFontColor('#59421d')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    sheet.getRange(footerStartRow, 1, 1, headers.length)
      .setBorder(true, false, false, false, false, false, '#b08a45', SpreadsheetApp.BorderStyle.SOLID);
    sheet.setRowHeights(footerStartRow, 2, 22);

    SpreadsheetApp.flush();
    const exportParameters = [
      'format=pdf',
      'size=A4',
      'portrait=true',
      'fitw=true',
      'horizontal_alignment=CENTER',
      'vertical_alignment=TOP',
      'sheetnames=false',
      'printtitle=false',
      'pagenumbers=false',
      'gridlines=false',
      'fzr=true',
      'top_margin=0.25',
      'bottom_margin=0.25',
      'left_margin=0.25',
      'right_margin=0.25',
      'gid=' + sheet.getSheetId(),
    ].join('&');
    const exportResponse = UrlFetchApp.fetch(
      'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(spreadsheet.getId())
        + '/export?' + exportParameters,
      {
        headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
        muteHttpExceptions: true,
      }
    );
    const status = exportResponse.getResponseCode();
    if (status < 200 || status >= 300) {
      throw new Error('Monthly wedding PDF export failed with HTTP ' + status + '.');
    }
    const pdf = exportResponse.getBlob().setName(fileName);
    if (pdf.getContentType() !== 'application/pdf') {
      throw new Error('Monthly wedding PDF export returned an unexpected file type.');
    }
    return pdf;
  } finally {
    DriveApp.getFileById(spreadsheet.getId()).setTrashed(true);
  }
}

function authorizeMonthlyWeddingPdfExport() {
  const file = createMonthlyWeddingPdfFile_({
    monthLabel: 'בדיקת הרשאות',
    updatedDateIso: Utilities.formatDate(new Date(), ISRAEL_TIME_ZONE, 'yyyy-MM-dd'),
    updatedDateLabel: 'בדיקת הרשאות',
    weddingTable: [],
  });
  if (file.getContentType() !== 'application/pdf') {
    throw new Error('Monthly wedding PDF export returned an unexpected file type.');
  }
}

function buildMonthlyCalendarEmailContent_(calendar, unsubscribeUrl, isTest) {
  const calendarUrl = WEDDING_EMAIL_SITE_URL + '/?tab=calendar';
  const monthlyWeddingTable = calendar.monthlyWeddingTable || [];
  const subject = (isTest ? '[בדיקה] ' : '') + calendar.updatedDateLabel
    + ' · ' + calendar.title + ' – ישיבת רנה של תורה';
  const weddingTableText = monthlyWeddingTable.length
    ? 'פרשה | תאריך | חתן | מחזור | אולם\n'
      + monthlyWeddingTable.map(function (row) {
        return [row.parasha, row.date, row.groom, row.cycle, row.hall].join(' | ');
      }).join('\n')
    : 'לא רשומות חתונות לחודש זה.';
  const textBody = (isTest ? 'זו הודעת בדיקה שנשלחה למנהל בלבד.\n\n' : '')
    + 'שלום,\n\nהנה לוח השמחות לחודש ' + calendar.monthLabel
    + ', מעודכן לתאריך ' + calendar.updatedDateLabel + ':\n\n'
    + 'מצורפים צילום PNG של לוח השנה כפי שהוא מוצג באתר וקובץ PDF של החתונות הקרובות המעודכן לתאריך זה.\n\n'
    + calendar.text + '\n\nטבלת החתונות:\n' + weddingTableText
    + '\n\nללוח המלא באתר: ' + calendarUrl
    + (unsubscribeUrl
      ? '\nלהסרת ההרשמה לעדכוני מייל: ' + unsubscribeUrl
      : '\nבמייל לנרשמים יופיע גם קישור להסרה.');
  const unsubscribeFooter = unsubscribeUrl
    ? '<p style="text-align:center;font-size:12px;color:#78716c;margin:18px 0 0">'
      + '<a href="' + escapeHtml_(unsubscribeUrl) + '" style="color:#78716c">'
      + 'להסרת ההרשמה לעדכוני המייל</a></p>'
    : (isTest
      ? '<p style="text-align:center;font-size:12px;color:#78716c;margin:18px 0 0">'
        + 'זו הודעת בדיקה שנשלחה למנהל בלבד.</p>'
      : '');
  const weddingTableHtml = monthlyWeddingTable.length
    ? '<table dir="rtl" style="width:100%;border-collapse:collapse;margin:8px 0 20px;'
      + 'font-size:14px;text-align:center">'
      + '<thead><tr>' + ['פרשה', 'תאריך', 'חתן', 'מחזור', 'אולם'].map(function (header) {
        return '<th style="border:1px solid #78716c;padding:7px;background:#f5f5f4">'
          + escapeHtml_(header) + '</th>';
      }).join('') + '</tr></thead><tbody>'
      + monthlyWeddingTable.map(function (row) {
        const parashaCell = row.parasha
          ? '<td' + (row.rowspan > 1 ? ' rowspan="' + row.rowspan + '"' : '')
            + ' style="border:1px solid #78716c;padding:7px;vertical-align:middle">'
            + escapeHtml_(row.parasha) + '</td>'
          : '';
        return '<tr>' + parashaCell
          + [row.date, row.groom, row.cycle, row.hall].map(function (value) {
            return '<td style="border:1px solid #78716c;padding:7px">'
              + escapeHtml_(value || '') + '</td>';
          }).join('') + '</tr>';
      }).join('') + '</tbody></table>'
    : '<p style="margin:8px 0 20px">לא רשומות חתונות לחודש זה.</p>';
  const htmlBody = '<div dir="rtl" style="max-width:760px;margin:0 auto;background:#fffcf5;'
    + 'font-family:Arial,sans-serif;color:#292524;line-height:1.7;border:1px solid #e7e5e4;'
    + 'border-radius:18px;overflow:hidden">'
    + '<div style="padding:24px;text-align:center;background:linear-gradient(135deg,#78350f,#451a03);'
    + 'color:#fff"><div style="font-size:12px;color:#fde68a">ישיבת רנה של תורה · כרמיאל</div>'
    + '<h1 style="font-size:24px;margin:8px 0 0">' + escapeHtml_(calendar.title) + '</h1></div>'
    + '<div style="padding:20px"><p style="margin:0 0 16px">שלום וברכה, הנה לוח השמחות'
    + ' והאירועים לחודש ' + escapeHtml_(calendar.monthLabel) + ', מעודכן לתאריך '
    + escapeHtml_(calendar.updatedDateLabel)
    + '. צילום PNG של הלוח וקובץ PDF של החתונות הקרובות מצורפים למייל.</p>'
    + '<h2 style="font-size:18px;margin:20px 0 8px">טבלת החתונות</h2>'
    + weddingTableHtml
    + '<div style="text-align:center;margin:24px 0 8px"><a href="' + escapeHtml_(calendarUrl)
    + '" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#92400e;'
    + 'color:#fff;text-decoration:none;font-weight:bold">למעבר ללוח המלא באתר</a></div>'
    + unsubscribeFooter + '</div></div>';
  return { subject: subject, textBody: textBody, htmlBody: htmlBody };
}

function cleanupDeliveredWeddingCardImages_(date, weddings, subscribers, deliveryProperties, groups) {
  const recipientIdsByWedding = Object.create(null);
  weddings.forEach(function (wedding) {
    recipientIdsByWedding[wedding.id] = [];
  });

  for (let index = 1; index < subscribers.length; index += 1) {
    const row = subscribers[index];
    const subscriberId = String(row[0] || '');
    const email = String(row[1] || '');
    const shiurim = getStoredShiurim_(row[2], groups);
    const token = String(row[5] || '');
    if (row[3] !== 'פעיל' || !email || !token) continue;

    weddings.forEach(function (wedding) {
      const weddingGroupIds = Array.isArray(wedding.groupIds) ? wedding.groupIds : [];
      if (shiurim.some(function (groupId) { return weddingGroupIds.indexOf(groupId) !== -1; })) {
        recipientIdsByWedding[wedding.id].push(subscriberId);
      }
    });
  }

  weddings.forEach(function (wedding) {
    const cleanupKey = weddingDeliveryPropertyKey_(WEDDING_CLEANUP_PROPERTY_PREFIX, date, wedding.id);
    if (deliveryProperties.getProperty(cleanupKey)) return;
    const recipientIds = recipientIdsByWedding[wedding.id];
    if (!recipientIds.length) return;
    const allEmailsSent = recipientIds.every(function (subscriberId) {
      const deliveryKey = weddingDeliveryPropertyKey_(WEDDING_DELIVERY_PROPERTY_PREFIX, date, subscriberId);
      return hasWeddingDelivery_(deliveryProperties, deliveryKey);
    });
    if (!allEmailsSent) return;
    if (permanentlyDeleteWeddingCardImages_(String(wedding.id))) {
      deliveryProperties.setProperty(cleanupKey, 'done');
    }
  });
}

function weddingDeliveryPropertyKey_(prefix, date, id) {
  return prefix + date + '_' + String(id || '');
}

function hasWeddingDelivery_(deliveryProperties, key) {
  if (deliveryProperties.getProperty(key)) return true;
  const cachedDelivery = CacheService.getScriptCache().get(key);
  if (!cachedDelivery) return false;
  deliveryProperties.setProperty(key, cachedDelivery);
  return true;
}

function pruneWeddingDeliveryState_(deliveryProperties, today) {
  const oldestDateToKeep = shiftIsraelDate_(today, -1);
  const allProperties = deliveryProperties.getProperties();
  Object.keys(allProperties).forEach(function (key) {
    const match = key.match(/^(?:wedding_sent_|wedding_card_cleaned_)(\d{4}-\d{2}-\d{2})_/);
    if (match && match[1] < oldestDateToKeep) {
      deliveryProperties.deleteProperty(key);
    }
  });
}

function shiftIsraelDate_(date, offsetDays) {
  const parts = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + offsetDays));
  return Utilities.formatDate(shifted, 'UTC', 'yyyy-MM-dd');
}

function getWeddingsForDate_(date) {
  const apiBase = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID
    + '/databases/(default)/documents/weddings';
  const weddings = [];
  let pageToken = '';
  do {
    const query = '?key=' + encodeURIComponent(FIREBASE_API_KEY)
      + '&pageSize=1000'
      + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const response = UrlFetchApp.fetch(apiBase + query, { muteHttpExceptions: true });
    const status = response.getResponseCode();
    if (status < 200 || status >= 300) {
      throw new Error('Firestore returned HTTP ' + status + '.');
    }
    const result = JSON.parse(response.getContentText());
    (result.documents || []).forEach(function (document) {
      const wedding = firestoreFieldsToObject_(document.fields || {});
      wedding.id = document.name.split('/').pop();
      if (wedding.dateGregorian === date) weddings.push(wedding);
    });
    pageToken = result.nextPageToken || '';
  } while (pageToken);
  return weddings;
}

function sendWeddingEmail_(email, shiur, date, weddings, subscriberId, token, cardAttachmentCache) {
  const unsubscribeUrl = makeUnsubscribeUrl_(subscriberId, token);
  const emailContent = makeWeddingEmailContent_(
    shiur,
    date,
    weddings,
    unsubscribeUrl,
    false,
    cardAttachmentCache
  );

  GmailApp.sendEmail(
    email,
    emailContent.subject,
    emailContent.textBody,
    {
      htmlBody: emailContent.htmlBody,
      attachments: emailContent.attachments,
      name: WEDDING_EMAIL_SENDER_NAME,
      ...getFeedbackReplyOptions_(null, ''),
    }
  );
}

function sendSubscriptionConfirmationEmail_(subscription) {
  const unsubscribeUrl = makeUnsubscribeUrl_(
    subscription.subscriberId,
    subscription.unsubscribeToken
  );
  const registeredAt = Utilities.formatDate(
    subscription.registeredAt,
    ISRAEL_TIME_ZONE,
    'dd/MM/yyyy HH:mm'
  );
  const consentAt = Utilities.formatDate(
    subscription.consentAt,
    ISRAEL_TIME_ZONE,
    'dd/MM/yyyy HH:mm'
  );
  const categories = getWeddingGroupNames_(subscription.shiurim, getWeddingGroups_()).join(', ');
  const deliverySchedule = getDeliveryScheduleLabel_(
    subscription.deliveryDay,
    subscription.deliveryHour
  );
  const subject = 'אישור הרשמה לעדכוני חתונות במייל';
  const textBody = 'שלום ' + subscription.name + ',\n\n'
    + 'ההרשמה לקבלת עדכוני חתונות במייל נקלטה. אלה הפרטים שנשמרו:\n\n'
    + 'שם: ' + subscription.name + '\n'
    + 'כתובת דוא״ל: ' + subscription.email + '\n'
    + 'קבוצות: ' + categories + '\n'
    + 'מצב ההרשמה: פעילה\n'
    + 'תאריך הצטרפות: ' + registeredAt + '\n'
    + 'תאריך אישור/עדכון אחרון: ' + consentAt + '\n\n'
    + 'הסכמה לקבלת עדכונים בקבוצות שנבחרו: ניתנה\n'
    + 'מועד שליחת הכרטיסיות: ' + deliverySchedule + '.\n'
    + 'השליחה מתבצעת בסמוך לשעה שנבחרה.\n\n'
    + 'להסרת ההרשמה: ' + unsubscribeUrl;
  const htmlBody = '<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.8;color:#292524">'
    + '<h2 style="color:#57251a">אישור הרשמה לעדכוני חתונות במייל</h2>'
    + '<p>שלום ' + escapeHtml_(subscription.name) + ',</p>'
    + '<p>ההרשמה לקבלת עדכוני חתונות במייל נקלטה. אלה הפרטים שנשמרו:</p>'
    + '<table role="presentation" cellpadding="6" style="border-collapse:collapse">'
    + '<tr><td><strong>שם</strong></td><td>' + escapeHtml_(subscription.name) + '</td></tr>'
    + '<tr><td><strong>כתובת דוא״ל</strong></td><td dir="ltr">'
    + escapeHtml_(subscription.email) + '</td></tr>'
    + '<tr><td><strong>קבוצות</strong></td><td>' + escapeHtml_(categories) + '</td></tr>'
    + '<tr><td><strong>מצב ההרשמה</strong></td><td>פעילה</td></tr>'
    + '<tr><td><strong>תאריך הצטרפות</strong></td><td>' + escapeHtml_(registeredAt) + '</td></tr>'
    + '<tr><td><strong>תאריך אישור/עדכון אחרון</strong></td><td>'
    + escapeHtml_(consentAt) + '</td></tr>'
    + '<tr><td><strong>הסכמה לקבלת עדכונים</strong></td><td>ניתנה</td></tr>'
    + '</table><p>מועד שליחת הכרטיסיות: ' + escapeHtml_(deliverySchedule)
    + '. השליחה מתבצעת בסמוך לשעה שנבחרה.</p>'
    + '<p><a href="' + escapeHtml_(unsubscribeUrl) + '">להסרת ההרשמה לעדכונים</a></p></div>';

  GmailApp.sendEmail(subscription.email, subject, textBody, {
    htmlBody: htmlBody,
    name: WEDDING_EMAIL_SENDER_NAME,
    ...getFeedbackReplyOptions_(null, ''),
  });
}

function getDeliveryScheduleLabel_(deliveryDay, deliveryHour) {
  const dayLabel = deliveryDay === 'two_days_before'
    ? 'יומיים לפני החתונה'
    : deliveryDay === 'day_before'
      ? 'יום לפני החתונה'
      : 'ביום החתונה';
  return dayLabel + ' בשעה ' + getStoredDeliveryHour_(deliveryHour) + ':00 (שעון ישראל)';
}

function makeUnsubscribeUrl_(subscriberId, token) {
  return ScriptApp.getService().getUrl()
    + '?action=confirmUnsubscribe&subscriberId=' + encodeURIComponent(subscriberId)
    + '&token=' + encodeURIComponent(token);
}

function makeWeddingEmailContent_(shiur, date, weddings, unsubscribeUrl, isTest, cardAttachmentCache) {
  if (!weddings.length) throw new Error('At least one wedding is required to build an email.');
  const dateLabel = [
    weddings[0].dayOfWeekHebrew,
    weddings[0].dateHebrew || date,
  ].filter(Boolean).join(', ');
  const attachments = weddings.map(function (wedding) {
    const cachedAttachment = cardAttachmentCache && cardAttachmentCache[wedding.id];
    if (cachedAttachment) return cachedAttachment.copyBlob();

    const imageFile = getWeddingCardImageFile_(String(wedding.id || ''));
    if (!imageFile) throw new Error('Wedding card image has not been synced.');
    const attachment = imageFile.getBlob().setName(weddingCardImageAttachmentName_(wedding));
    if (cardAttachmentCache) cardAttachmentCache[wedding.id] = attachment;
    return attachment.copyBlob();
  });
  const weddingCardsHtml = weddings.map(function (wedding, index) {
    const couple = escapeHtml_(wedding.groomName || 'החתן') + ' עב״ג '
      + escapeHtml_(wedding.brideName || 'הכלה');
    const location = [wedding.hallName, wedding.city, wedding.address]
      .filter(Boolean).join(', ');
    const cardUrl = escapeHtml_(weddingCardUrl_(wedding.id));
    return '<tr><td style="padding:0 0 18px">'
      + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
      + 'style="border:1px solid #ead8b4;border-radius:18px;background:#fff;overflow:hidden">'
      + '<tr><td style="padding:20px 22px 10px;text-align:right">'
      + '<div style="font-family:Assistant,Arial,sans-serif;font-size:20px;font-weight:700;'
      + 'color:#57251a;line-height:1.6">' + couple + '</div>'
      + (location ? '<div style="padding-top:4px;font-family:Assistant,Arial,sans-serif;'
        + 'font-size:14px;color:#6b625b;line-height:1.8">' + location + '</div>' : '')
      + '<div style="padding-top:12px"><a href="' + cardUrl + '" '
      + 'style="display:inline-block;padding:11px 20px;border-radius:999px;'
      + 'background:#733c22;color:#fffaf0;text-decoration:none;font-family:Assistant,Arial,sans-serif;'
      + 'font-size:14px;font-weight:700">פתיחת הכרטיסייה באתר</a></div>'
      + '</td></tr></table></td></tr>';
  }).join('');
  const countText = weddings.length === 1
    ? 'כרטיסיית החתונה מצורפת למייל.'
    : 'מצורפות ' + weddings.length + ' כרטיסיות חתונה למייל.';
  const title = weddingEmailTitle_(weddings);
  const subject = (isTest ? '[בדיקה] ' : '') + title;
  const testBanner = isTest
    ? '<tr><td style="padding:10px 20px;background:#fef3c7;text-align:center;'
      + 'font-size:13px;font-weight:bold;color:#78350f">דוגמת ניסיון ממסך הניהול — לא נשלח לנרשמים</td></tr>'
    : '';
  const footerHtml = isTest
    ? '<div>דוגמת ניסיון שנשלחה ממסך הניהול.</div>'
    : '<div>הודעה אוטומטית לנרשמים לעדכוני חתונות במייל.</div>'
      + '<a href="' + escapeHtml_(unsubscribeUrl) + '" style="color:#92400e">להסרה מעדכוני המייל</a>';
  const htmlBody = '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><body '
    + 'style="margin:0;padding:0;background:#f3f0e9;font-family:Assistant,Arial,sans-serif;color:#292524">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
    + 'style="background:#f3f0e9;padding:30px 12px"><tr><td align="center">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
    + 'style="max-width:760px;background:#fffdfa;border:1px solid #e8dfd1;border-radius:22px;overflow:hidden">'
    + '<tr><td style="padding:28px 24px 20px;background:#2c211d;text-align:center">'
    + getWeddingEmailGobletsSvg_()
    + '<div style="font-family:Assistant,Arial,sans-serif;font-size:26px;font-weight:800;'
    + 'letter-spacing:.2px;color:#fffaf0;line-height:1.5">שמחות הישיבה</div>'
    + '<div style="font-family:Assistant,Arial,sans-serif;font-size:14px;color:#e8c987;line-height:1.8">'
    + 'ישיבת רנה של תורה - כרמיאל</div>'
    + '<div style="padding-top:8px;font-family:Assistant,Arial,sans-serif;font-size:13px;color:#f3d996">'
    + 'קול ששון וקול שמחה · קול חתן וקול כלה</div>'
    + '</td></tr>' + testBanner
    + '<tr><td style="padding:30px 24px 12px;text-align:right">'
    + '<p style="margin:0 0 14px;font-family:Assistant,Arial,sans-serif;font-size:16px;color:#51443a">'
    + 'שלום וברכה,</p>'
    + '<h1 style="margin:0 0 10px;font-family:Frank Ruhl Libre,Assistant,Arial,sans-serif;'
    + 'font-size:27px;color:#57251a;line-height:1.4">' + title + '</h1>'
    + '<p style="margin:0 0 8px;font-family:Assistant,Arial,sans-serif;font-size:15px;'
    + 'line-height:1.9;color:#62584f">'
    + 'יום ' + escapeHtml_(dateLabel) + ' · ' + escapeHtml_(shiur) + '</p>'
    + '<p style="margin:0 0 24px;font-family:Assistant,Arial,sans-serif;font-size:15px;'
    + 'line-height:1.9;color:#62584f">'
    + countText + ' אפשר לפתוח כל כרטיסייה גם באתר.</p>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    + weddingCardsHtml
    + '</table><p style="margin:8px 0 10px;font-family:Assistant,Arial,sans-serif;font-size:14px;line-height:1.8">'
    + '<a href="' + escapeHtml_(WEDDING_EMAIL_SITE_URL) + '" style="color:#733c22;font-weight:bold">'
    + 'למעבר לאתר שמחות הישיבה</a></p></td></tr>'
    + '<tr><td style="padding:20px 24px;background:#f8f5ef;border-top:1px solid #eee6da;'
    + 'text-align:center;font-family:Assistant,Arial,sans-serif;font-size:12px;line-height:1.9;color:#777068">'
    + footerHtml
    + '</td></tr></table></td></tr></table></body></html>';
  const textCards = weddings.map(function (wedding) {
    return '- ' + (wedding.groomName || 'החתן') + ' עב״ג ' + (wedding.brideName || 'הכלה')
      + ': ' + weddingCardUrl_(wedding.id);
  }).join('\n');
  const textBody = (isTest ? 'דוגמת ניסיון ממסך הניהול — לא נשלח לנרשמים\n\n' : '')
    + 'שלום וברכה,\n\n' + title + '\n'
    + 'יום ' + dateLabel + ' · ' + shiur + '\n\n'
    + countText + '\n' + textCards + '\n\n'
    + (unsubscribeUrl ? 'להסרה מעדכוני המייל: ' + unsubscribeUrl : WEDDING_EMAIL_SITE_URL);
  return {
    subject: subject,
    htmlBody: htmlBody,
    textBody: textBody,
    attachments: attachments,
  };
}

function weddingEmailTitle_(weddings) {
  const groomNames = Array.from(new Set(weddings.map(function (wedding) {
    return String(wedding.groomName || 'החתן').trim();
  }).filter(Boolean)));
  const nameSummary = groomNames.length > 2
    ? groomNames.slice(0, 2).join(' ו') + ' ועוד'
    : groomNames.join(' ו');
  return 'חתונה - ' + (nameSummary || 'החתן');
}

function getWeddingEmailGobletsSvg_() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="112" height="75" viewBox="0 0 180 120" '
    + 'style="display:block;width:112px;height:75px;margin:0 auto 12px" aria-hidden="true">'
    + '<g stroke="#fcd34d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">'
    + '<path d="M13 15h64l-8 36c-3 15-12 26-24 31-12-5-21-16-24-31z" fill="#7f1d1d"/>'
    + '<path d="M20 24h50M45 82v22m-17 0h34"/>'
    + '<path d="M103 15h64l-8 36c-3 15-12 26-24 31-12-5-21-16-24-31z" fill="#7f1d1d"/>'
    + '<path d="M110 24h50m-25 58v22m-17 0h34"/></g>'
    + '<path d="M19 25h52l-4 22H24zM109 25h52l-4 22h-43z" fill="#b91c1c"/>'
    + '<path d="M78 18c4-7 8-7 12 0m-8-8c4-6 8-6 12 0" stroke="#ef4444" '
    + 'stroke-linecap="round" stroke-width="3"/></svg>';
}

function getSubscriberSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('WEDDING_EMAIL_SPREADSHEET_ID');
  if (!spreadsheetId) {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      spreadsheetId = properties.getProperty('WEDDING_EMAIL_SPREADSHEET_ID');
      if (!spreadsheetId) {
        const spreadsheet = SpreadsheetApp.create('נרשמים לעדכוני חתונות');
        properties.setProperty('WEDDING_EMAIL_SPREADSHEET_ID', spreadsheet.getId());
        spreadsheetId = spreadsheet.getId();
      }
    } finally {
      lock.releaseLock();
    }
  }

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  let subscribers = spreadsheet.getSheetByName(SUBSCRIBERS_SHEET);
  if (!subscribers) {
    subscribers = spreadsheet.getSheets()[0];
    subscribers.setName(SUBSCRIBERS_SHEET);
  }
  if (subscribers.getLastRow() === 0) {
    subscribers.appendRow([
      'מזהה', 'דוא״ל', 'קטגוריות', 'מצב', 'נוצר בתאריך', 'אסימון הסרה',
      'הסכמה בתאריך', 'שם', 'יום שליחה', 'שעת שליחה',
    ]);
  } else {
    subscribers.getRange(1, 8, 1, 3).setValues([['שם', 'יום שליחה', 'שעת שליחה']]);
  }
  const cleanupLock = LockService.getScriptLock();
  if (cleanupLock.tryLock(1000)) {
    try {
      LEGACY_EMAIL_HISTORY_SHEETS.forEach(function (sheetName) {
        const historySheet = spreadsheet.getSheetByName(sheetName);
        if (historySheet) spreadsheet.deleteSheet(historySheet);
      });
    } finally {
      cleanupLock.releaseLock();
    }
  }
  return spreadsheet;
}

function firestoreFieldsToObject_(fields) {
  const result = {};
  Object.keys(fields).forEach(function (key) {
    result[key] = firestoreValueToJs_(fields[key]);
  });
  return result;
}

function firestoreValueToJs_(value) {
  if (!value) return null;
  if (Object.prototype.hasOwnProperty.call(value, 'stringValue')) return value.stringValue;
  if (Object.prototype.hasOwnProperty.call(value, 'integerValue')) return Number(value.integerValue);
  if (Object.prototype.hasOwnProperty.call(value, 'doubleValue')) return Number(value.doubleValue);
  if (Object.prototype.hasOwnProperty.call(value, 'booleanValue')) return value.booleanValue;
  if (Object.prototype.hasOwnProperty.call(value, 'timestampValue')) return value.timestampValue;
  if (Object.prototype.hasOwnProperty.call(value, 'nullValue')) return null;
  if (value.mapValue) return firestoreFieldsToObject_(value.mapValue.fields || {});
  if (value.arrayValue) return (value.arrayValue.values || []).map(firestoreValueToJs_);
  return null;
}

function jsonp_(callback, result) {
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(result) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function postMessageResponse_(callbackId, result) {
  const id = String(callbackId || '');
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) {
    return HtmlService.createHtmlOutput('בקשה לא תקינה.');
  }
  const message = JSON.stringify({
    type: 'wedding-email-broadcast',
    callbackId: id,
    result: result,
  }).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return HtmlService.createHtmlOutput(
    '<!doctype html><meta charset="utf-8"><script>window.top.postMessage('
    + message + ',"*");</script>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function weddingCardUrl_(weddingId) {
  return WEDDING_EMAIL_SITE_URL + '/?wedding=' + encodeURIComponent(weddingId) + '&open=download';
}

function isValidEmail_(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sha256Hex_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value)
    .map(function (byte) {
      const unsignedByte = byte < 0 ? byte + 256 : byte;
      return ('0' + unsignedByte.toString(16)).slice(-2);
    }).join('');
}

function escapeHtml_(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character];
  });
}

