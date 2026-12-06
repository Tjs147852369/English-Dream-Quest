const { environmentPage } = require('../environment-page')
const { unlocked, makeRounds, grade } = require('./engine')
const progress = require('../progress')
const audio = require('../audio')
const {stations}=require('../lumi/home')
const speech=require('../lumi/settings')
const {optionPresentation}=require('./quiz-ui')
const {shortDeck,remember,finishShort}=require('./short-lesson')

const labels = ['萌芽启蒙','星光成长','梦境探索']

function coursePage(course) {
  const environment = environmentPage(course.id)
  const curriculum = course.chapters.map(({id,label,level,cards})=>({id,label,level,count:cards.length}))
  return {
    ...environment,
    data:{
      course: { id:course.id,name:course.name,english:course.english,site:course.site,
        accent:course.accent,tone:course.tone,preview:course.preview,intro:course.intro, fullCount:course.fullCount },
      chapters:curriculum, modes:course.modes.map(({ id,label,level })=>({ id,label,level })),
      stats:{}, top:33,bottom:14,stars:0,drawing:false,reduced:false,view:'hub', lesson:null,
      index:0,length:0,chapter:null,lessonKey:'',progressBar:0,difficulty:1,levelLabel:labels[0],mode:null,
      question:null,step:0,total:0,selected:{},selection:[],feedback:'',done:false,correct:false,
      short:false,more:false,earned:0,canReview:false,hasVoice:true,pausedAudio:false,hint:false,showChinese:false,voiceKind:'name',colored:'',modelLit:false
    },
    onLoad(query) {
      environment.onLoad.call(this)
      this.autoReview=query?.review==='1'
      this.autoLearn=this.routeLearn=query?.learn==='1'
    },
    onShow() {
      environment.onShow.call(this)
      this.setData({pausedAudio:false})
      this.lastTick=Date.now()
      this.activityAt=this.lastTick
      this.reloadCourse()
      this.speech=speech.load().settings
      clearInterval(this.clock)
      this.clock=setInterval(()=>this.tick(),3000)
      if(this.autoReview) {this.autoReview=false;this.reviewCourse()}
      if(this.autoLearn) {this.autoLearn=false;this.beginShort()}
    },
    onHide() {
      this.tick()
      clearInterval(this.clock)
      environment.onHide.call(this)
    },
    redrawScene() {
      if(this.data.view==='hub') {
        if(this.scene)this.scene.resume()
        else this.mountEnvironment()
      } else this.scene?.pause()
    },
    trainWithLumi() {
      const activity={fruit:'dialogue',life:'dialogue',rainbow:'sentence',numbers:'sentence',letters:'word'}[course.id]||'word'
      stations(wx,course.id,activity,this.data.lesson?.id)
    },
    mark() { this.activityAt=Date.now() },
    tick() {
      if(!this.visible || !this.state) return
      const now=Date.now()
      const past=this.lastTick || now
      const seconds=Math.min(6,Math.floor(Math.max(0,Math.min(now,this.activityAt+45000)-past)/1000))
      if(this.data.view!=='hub' && !this.data.done && seconds && progress.addTime(this.state,seconds,now)) progress.save(this.state)
      this.lastTick=now
      const limit=!progress.remaining(this.state)
      if(this.data.limit!==limit) this.setData({ limit })
      if(limit) audio.stopVoice()
    },
    permit() {
      this.tick()
      if(!progress.remaining(this.state)) {
        wx.showToast({title:'今天的学习时间已用完',icon:'none'})
        return false
      }
      this.mark()
      return true
    },
    reloadCourse() {
      const {settings}=this.state, difficulty=settings.difficulty || 1
      const possible=unlocked(course,difficulty)
      const due=progress.review(this.state,300).filter(key=>possible.some(chapter=>chapter.cards.some(card=>card.key===key)))
      const learned=course.cards.filter(card=>this.state.words[card.key]?.seen || this.state.words[card.key]?.correct).length
      const chapters=curriculum.map(chapter=>({...chapter,allowed:chapter.level<=difficulty}))
      const modes=this.data.modes.map(mode=>({...mode,allowed:mode.level<=difficulty}))
      this.setData({difficulty,levelLabel:labels[difficulty-1],chapters,modes,canReview:due.length>0,
        learned,stars:progress.stars(this.state),hasVoice:settings.voice&&settings.voiceVolume>0&&settings.volume>0})
      this.due=due
    },
    saveCourse() { progress.save(this.state);this.reloadCourse() },
    back() {
      if(this.data.view==='hub') {environment.back.call(this);return}
      this.tick()
      audio.stopVoice()
      this.lessonDeck=null
      this.setData({view:'hub',short:false,done:false,question:null,lesson:null})
      this.redrawScene()
    },
    toggleMore() { this.setData({more:!this.data.more}) },
    beginShort(event) {
      if(!this.permit() || this.data.view!=='hub')return
      const chosen=event?.currentTarget?.dataset?.id
      if(chosen)this.currentCategory=chosen
      const allowed=unlocked(course,this.data.difficulty)
      const chapter=allowed.find(item=>item.id===this.currentCategory)
      const all=allowed.flatMap(item=>item.cards)
      const focused=chapter?.cards || all
      const cards=shortDeck(focused,this.state)
      if(cards.length<3) cards.push(...shortDeck(all.filter(card=>!cards.includes(card)),this.state).slice(0,3-cards.length))
      if(!cards.length)return
      this.lessonDeck=cards
      this.visited=new Set()
      this.chapter={label:course.name,cards}
      this.setData({short:true,chineseAvailable:this.speech?.chinese!==0})
      this.showLesson(0)
    },
    continueLearning() {
      this.back()
      this.beginShort()
    },
    selectTopic(event) {
      this.currentCategory=event.currentTarget.dataset.id || null
      this.beginShort()
    },
    rememberShort(card) {
      if(remember(this.state,card.key,card,this.visited)) {
        progress.save(this.state)
        this.setData({knowledge:progress.knowledge(this.state,card.key)})
      }
    },
    advanceShort() {
      if(!this.data.short || this.data.view!=='lesson' || !this.permit())return
      this.rememberShort(this.data.lesson)
      if(this.data.index+1<this.lessonDeck.length){this.showLesson(this.data.index+1);return}
      this.startMode({id:'listen',label:'练一练',style:'listen',level:1},this.lessonDeck.map(card=>card.key))
    },
    openChapter(event) {
      const chapter=course.chapters.find(chapter=>chapter.id===event.currentTarget.dataset.id)
      if(!chapter || chapter.level>this.data.difficulty || !this.permit())return
      this.chapter=chapter
      this.setData({short:false})
      this.showLesson(0)
    },
    showLesson(index) {
      const lesson=this.chapter?.cards[index]
      if(!lesson)return
      audio.stopVoice()
      this.setData({found:false,view:'lesson',chapter:this.chapter.label,lesson,knowledge:progress.knowledge(this.state,lesson.key),index,length:this.chapter.cards.length,voiceKind:'name',showChinese:this.data.short && (this.speech?.chinese===2 || (this.speech?.chinese!==0 && !lesson.story))})
      this.redrawScene()
    },
    shift(event) {
      if(this.permit()) this.showLesson(this.data.index+Number(event.currentTarget.dataset.delta))
    },
    discover() {
      if(!this.permit())return
      this.setData({found:true})
      audio.sound('select')
      this.hear({currentTarget:{dataset:{kind:'name'}}})
    },
    chinese() {this.setData({showChinese:!this.data.showChinese})},
    toggleAudio() {
      const pausedAudio=!this.data.pausedAudio
      audio.pauseAll(pausedAudio)
      this.setData({pausedAudio})
    },
    hear(event) {
      if(!this.permit())return
      if(this.data.pausedAudio){wx.showToast({title:'点顶部按钮继续声音',icon:'none'});return}
      const card=this.data.lesson
      const kind=event.currentTarget.dataset.kind
      const src=kind==='sound'&&card.sound ? '/worlds/'+course.id+'/assets/'+card.id+'-sound.mp3'
        : kind==='example'&&card.exampleVoice ? card.exampleVoice : card.voice
      this.setData({voiceKind:kind})
      audio.music(course.ambience)
      const complete=()=>{
        if(!this.visible || !progress.remaining(this.state))return
        if(this.data.short){this.rememberShort(card);return}
        progress.learn(this.state,card.key)
        progress.describe(this.state,card.key,card)
        this.saveCourse()
      }
      const started=audio.speak(src,{rate:this.speech?.rate,end:complete,error:()=>wx.showToast({title:'请重试音频',icon:'none'})})
      if(!started)complete()
    },
    openMode(event) {
      const mode=course.modes.find(mode=>mode.id===event.currentTarget.dataset.id)
      if(mode && mode.level<=this.data.difficulty) this.startMode(mode)
    },
    reviewCourse() {
      if(!this.due?.length)return
      this.startMode({id:'review',label:'回想练习',style:'listen',level:1},this.due)
    },
    startMode(mode,due) {
      if(!this.permit())return
      const namespace=course.id+'/'+mode.id
      const pool=unlocked(course,this.data.difficulty).flatMap(chapter=>chapter.cards).filter(card=>(!mode.kind || card.kind===mode.kind) && (!mode.maxAmount || card.amount<=mode.maxAmount))
      const count=mode.rounds ? mode.rounds.filter(([id])=>pool.some(card=>card.id===id)).length : pool.length
      const stages=Array.from({length:Math.max(1,Math.ceil(count/3))},(_,index)=>index+1)
      const last=stage=>this.state.levels[namespace+':'+stage]?.at || 0
      this.level=stages.sort((a,b)=>last(a)-last(b)||a-b)[0]
      if(due) this.level='review'
      const offset=due ? 0 : (this.level-1)*3
      const seen=pool.filter(card=>this.state.words[card.key]?.seen || this.state.words[card.key]?.correct)
      const preferred=due || (!mode.rounds && seen.length>=3
        ? [...(this.due || []), ...seen.slice(offset).concat(seen.slice(0,offset)).map(card=>card.key)] : undefined)
      const priority = preferred?.length && preferred.length<3
        ? [...new Set([...preferred,...pool.map(card=>card.key)])] : preferred
      this.rounds=makeRounds(course,mode,this.data.difficulty,priority,offset)
      if(!this.rounds.length)return
      if(this.data.short && this.rounds.length>1) {
        const last=this.rounds[this.rounds.length-1]
        last.listen=false
        last.prompt=last.word.image?'给单词配一张图':'找到与提示相符的选项'
      }
      this.attempts=0;this.right=0;this.reward=0
      this.setData({view:'play',mode:{id:mode.id,label:mode.label,style:mode.style||'',ordered:!!mode.ordered},
        total:this.rounds.length,done:false,earned:0})
      this.redrawScene()
      this.showQuestion(0)
    },
    showQuestion(step) {
      audio.stopAnswerSound()
      const question=this.rounds[step]
      audio.stopVoice()
      const presentation=optionPresentation(question.choices,course.id,question.englishOptions,this.data.difficulty)
      const visual={...question,...presentation,showGroups:question.groups?.map(amount=>({id:amount,dots:Array.from({length:amount},(_,i)=>i)})),
        dots:typeof question.clue==='number'?Array.from({length:question.clue},(_,index)=>index):[]}
      this.setData({question:visual,step,selection:[],selectionLabels:[],selected:{},feedback:'',correct:false,retryChoice:'',hint:false,promptActive:false,colored:'',progressBar:(step/this.rounds.length)*100})
      if(question.listen || this.data.short)this.playPrompt()
    },
    playPrompt() {
      if(!this.data.question || this.data.done || this.data.pausedAudio || !this.permit())return
      const src=this.data.question.voice
      if(!src)return
      audio.stopAnswerSound()
      audio.music(course.ambience)
      this.setData({promptActive:false})
      audio.speak(src,{rate:this.speech?.rate,
        play:()=>this.setData({promptActive:true}),
        end:()=>this.setData({promptActive:false}),
        error:()=>{this.setData({promptActive:false});wx.showToast({title:'语音稍后可重试',icon:'none'})}})
    },
    toggleHint(){this.setData({hint:!this.data.hint})},
    pick(event) {
      if(this.data.correct || this.data.done || !this.permit())return
      const question=this.data.question, choice=question.choices.find(choice=>choice.id===event.currentTarget.dataset.id)
      if(!choice)return
      const previous=this.data.selection
      const selection=previous.includes(choice.id)?previous.filter(id=>id!==choice.id):[...previous,choice.id]
      if(selection.length>question.correct.length)return
      const selected=Object.fromEntries(selection.map(id=>[id,true]))
      const selectionLabels=selection.map(id=>({ id,label:question.choices.find(option=>option.id===id).en }))
      this.setData({ selection,selectionLabels,selected,colored:choice.color||'' })
      if(selection.length===question.correct.length && this.data.mode.style!=='juice')this.mix()
    },
    mix() {
      if(this.data.correct || this.data.done || !this.permit())return
      const question=this.data.question, selection=this.data.selection
      if(selection.length!==question.correct.length)return
      this.attempts++
      const correct=grade(question,selection,this.data.mode.ordered)
      const activity=this.data.short?(question.listen?'listen':'match'):this.data.mode.id
      const earned=progress.attempt(this.state,question.word.key,course.id+'/'+activity,correct,Date.now(),
        {stars:this.data.short?0:1})
      progress.describe(this.state,question.word.key,question.word)
      if(correct) {
        this.reward+=earned;this.right++
        audio.stopVoice()
        this.setData({correct:true,retryChoice:'',promptActive:false,feedback:earned?'答对了，收下一颗星星！':'答对了，继续探险。'})
        audio.sound(this.data.short?'correct':earned?'star':'correct')
        if(!this.data.short && this.data.mode.style==='juice')audio.speak('/assets/great.wav')
      } else {
        this.setData({selected:{},selection:[],selectionLabels:[],retryChoice:selection[0],feedback:'慢慢来，再试一次。'})
        if(question.voice) this.playPrompt()
      }
      this.saveCourse()
    },
    next() {
      if(!this.data.correct || this.data.done || !this.permit())return
      const step=this.data.step+1
      if(step<this.rounds.length){this.showQuestion(step);return}
      audio.stopVoice()
      const earned=this.data.short?finishShort(this.state,course.id,this.right,this.attempts)
        : progress.complete(this.state,course.id+'/'+this.data.mode.id,this.level,this.right,this.attempts)
      this.setData({done:true,earned:this.reward+earned,score:this.right+' / '+this.attempts,progressBar:100})
      audio.sound(earned?'star':'correct')
      this.saveCourse()
    }
  }
}

module.exports={coursePage}
