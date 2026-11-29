// Deploy as a web app: execute as the owner; HTTPS access for anyone.
// Authentication is mandatory HMAC, not the public deployment URL.
// Set PULSE_SECRET (64 random hex characters) and PULSE_TO in Script Properties.
// Uses MailApp only: this script cannot read the mailbox.
function doPost(event) {
  var lock = LockService.getScriptLock();
  try {
    if (!event || !event.postData || event.postData.contents.length > 20000) throw Error('Request rejected');
    var input = JSON.parse(event.postData.contents);
    var props = PropertiesService.getScriptProperties();
    var secret = props.getProperty('PULSE_SECRET');
    var recipient = props.getProperty('PULSE_TO');
    if (!secret || secret.length < 32 || recipient !== 'vithsnomad@gmail.com') throw Error('Not configured');
    if (!Number.isSafeInteger(input.timestamp) || Math.abs(Date.now() - input.timestamp) > 300000) throw Error('Expired');
    if (typeof input.id !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(input.id)) throw Error('Invalid id');
    if (typeof input.subject !== 'string' || !input.subject.startsWith('Nomad Pulse: ') || input.subject.length > 200 || /[\r\n]/.test(input.subject)) throw Error('Invalid subject');
    if (typeof input.text !== 'string' || input.text.length > 12000 || !input.text.length) throw Error('Invalid body');
    var canonical = input.timestamp + '\n' + input.id + '\n' + input.subject + '\n' + input.text;
    var signature = Utilities.computeHmacSha256Signature(canonical, secret, Utilities.Charset.UTF_8).map(function(b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
    if (typeof input.signature !== 'string' || input.signature.length !== signature.length) throw Error('Unauthorized');
    var mismatch = 0;
    for (var i = 0; i < signature.length; i++) mismatch |= signature.charCodeAt(i) ^ input.signature.charCodeAt(i);
    if (mismatch) throw Error('Unauthorized');
    lock.waitLock(10000);
    var key = 'sent_' + input.id;
    if (props.getProperty(key)) return json_({ok:true, duplicate:true});
    if (MailApp.getRemainingDailyQuota() < 1) throw Error('Quota exhausted');
    MailApp.sendEmail({to:recipient, subject:input.subject, body:input.text, name:'Nomad Pulse'});
    props.setProperty(key, String(Date.now()));
    var all = props.getProperties();
    Object.keys(all).filter(function(k) { return k.indexOf('sent_') === 0 && Number(all[k]) < Date.now() - 7 * 86400000; }).forEach(function(k) { props.deleteProperty(k); });
    return json_({ok:true});
  } catch (error) {
    // Never echo input, signatures, tokens or Google exception details.
    return json_({ok:false});
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }

// Run once as the owner before deployment. Creates a private key without logging it.
function initializeRelay() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty("PULSE_TO", "vithsnomad@gmail.com");
  if (!props.getProperty("PULSE_SECRET")) props.setProperty("PULSE_SECRET", Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, ""));
  return "Relay initialized. Private key stored in Script Properties; not logged.";
}
