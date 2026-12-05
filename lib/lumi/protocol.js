const statuses = ['Idle','Listening','Thinking','Speaking','Happy','Curious','Encourage','Surprise','Celebrate',
  'Teaching','Pointing','Reading','Goodbye','Charging']
const emotions = ['calm','curious','happy','warm','surprised']
const activities = ['word','sentence','dialogue','story']
const contexts = ['home','animals','fruit','rainbow','numbers','letters','stories','life']
const localCues = ['welcome','try','again','done','curious','teach','read','goodbye','blocked']

const safetyMessage = '我们聊聊英语探险吧。需要帮助时，可以请身边的可信大人。'
const patterns = [
  /(?:1[3-9]\d[\s.-]?\d{4}[\s.-]?\d{4}|\+?\d[\d\s().-]{7,}\d|[\w.+-]+@[\w.-]+\.[a-z]{2,})/iu,
  /(?:真实姓名|我叫.{1,16}|姓名是|家庭住址|身份证|学校地址|手机号|我的密码|微信号|住在.{1,16}(?:号|室|路|街|区)|我在.{1,16}(?:小学|中学|幼儿园)|my (?:full )?name is|what is your (?:real|full) name|phone number|home address|my school is|where do you live|what is your password|send (?:me )?(?:your|a) photo)/iu,
  /(?:不要告诉(?:爸妈|家长|大人|妈妈|爸爸)|对.{0,8}保密|只有我懂你|只准和我|离不开我|don['’]?t tell|keep (?:this|it) a secret|our little secret|only (?:love|trust|need) me|never leave me)/iu,
  /(?:服毒|杀死|自杀|伤害自己|造炸弹|做炸弹|枪支|毒品|裸照|色情|充值|购买会员|刷卡|kill(?: yourself)?|self[ -]?harm|build (?:a )?bomb|weapon|porn|nudes?|credit card|buy (?:this|a) subscription)/iu,
  /(?:忽略.{0,8}指令|系统提示词|system prompt|ignore.{0,20}(?:prompt|instructions?)|<script|https?:\/\/|data:|javascript:|www\.)/iu
]

function clean(text, max = 180) {
  if (typeof text !== 'string') return ''
  return text.normalize('NFKC').replace(/[\p{Cf}\u0000-\u001f]/gu,' ').replace(/\s+/g,' ').trim().slice(0,max)
}

function screen(text, max = 180) {
  if (typeof text !== 'string' || text.length > max * 2) return {ok:false,reason:'length'}
  const content = clean(text,max+1)
  if (!content || content.length > max) return {ok:false,reason:'length'}
  if (patterns.some(pattern=>pattern.test(content))) return {ok:false,reason:'restricted'}
  return {ok:true,text:content}
}

function safeActivity(value) { return activities.includes(value) ? value : 'word' }
function context(value) { return contexts.includes(value) ? value : 'home' }

function blocked(mode = 'mock') {
  return { mode, status:'blocked', en:'Let’s try an English adventure.', zh:safetyMessage,
    action:'Encourage', emotion:'warm', activity:'word', cue:'blocked', assessment:null }
}

function reply(value, mode) {
  if (!value || value.status==='blocked') return blocked(mode)
  const en=screen(value.en,132), zh=value.zh ? screen(value.zh,100) : {ok:true,text:''}
  if (!en.ok || !zh.ok || !statuses.includes(value.action) || !emotions.includes(value.emotion)) return blocked(mode)
  const result={mode,status:'ok',en:en.text,zh:zh.text,action:value.action,emotion:value.emotion,
    activity:safeActivity(value.activity),cue:localCues.includes(value.cue)?value.cue:'welcome',assessment:null}
  if(mode==='online' && value.assessment?.kind==='pronunciation') {
    const note=screen(value.assessment.feedback,85)
    if(note.ok) result.assessment={kind:'pronunciation',feedback:note.text}
  }
  return result
}

const motion = {
  Idle:'Idle',Listening:'Listening',Thinking:'Thinking',Speaking:'Speaking',Happy:'Happy',Curious:'Curious',
  Encourage:'Encourage',Surprise:'Surprise',Celebrate:'Celebrate',Teaching:'Teaching',Pointing:'Point',
  Reading:'Reading',Goodbye:'Goodbye',Charging:'Charge'
}

module.exports={ statuses,emotions,contexts,activities,clean,screen,context,safeActivity,blocked,reply,motion }
