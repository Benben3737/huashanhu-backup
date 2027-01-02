(function () {
  const root = document.querySelector("[data-publish]");
  if (!window.HuashanhuCloud) return;
  const h = window.HuashanhuStore.h;
  const gate = root && root.querySelector("[data-publish-gate]");
  const form = root && root.querySelector("[data-publish-form]");
  const status = root && root.querySelector("[data-publish-status]");
  const list = document.querySelector("[data-live-courses]");
  const taxonomy = window.HuashanhuTaxonomy;
  const domainBinder = form ? taxonomy.bindDomainSelect(form.elements.domain, form.elements.sub) : null;
  if (!root) { loadCatalog(); return; }
  const DRAFT_KEY = "hsh.publish.draft.v1";
  const LIMITS = { video: 200, audio: 20, image: 10 }; const LIMIT_LABEL = { video: "视频不超过 200MB", audio: "音频不超过 20MB", image: "图片不超过 10MB" };
  const ACCEPT = { video: "video/*", image: "image/*", audio: "audio/*", link: "" };
  const DROP_TITLE = {
    video: "把视频拖到这里，或点这里选择文件",
    image: "把照片拖到这里，或点这里选择文件",
    audio: "把音频拖到这里，或点这里选择文件",
    link: "链接形式不用上传文件",
  };
  let pickedFile = null;
  let previewUrl = "";

  function say(text) { status.textContent = text; }
  const guestCopy = "请先完成邀请登录。未登录不会把内容写入 CloudBase。";
  const memberCopy = "已登录。发布会写入 CloudBase，作者是这次登录的身份，不会上传本机草稿。发布专项课程 +5 分，心得或作品 +1 分。";
  function showGate() {
    const signedIn = window.HuashanhuAuth && window.HuashanhuAuth.session();
    if (signedIn) {
      gate.setAttribute("data-copy", "community.publish.member");
      gate.textContent = window.HuashanhuCopy ? window.HuashanhuCopy.text("community.publish.member", memberCopy) : memberCopy;
      form.hidden = false;
    } else {
      gate.setAttribute("data-copy", "community.publish.guest");
      gate.textContent = window.HuashanhuCopy ? window.HuashanhuCopy.text("community.publish.guest", guestCopy) : guestCopy;
      form.hidden = true;
    }
  }
  document.addEventListener("huashanhu-copy", showGate);
  showGate();

  // ---- media type picker ----
  const dropzone = root.querySelector("[data-dropzone]");
  const dropTitle = root.querySelector("[data-drop-title]");
  const fileInput = form.elements.mediaFile;
  const linkField = root.querySelector("[data-link-field]");
  function setMediaType(type) {
    form.elements.mediaType.value = type;
    root.querySelectorAll("[data-media-pick]").forEach((b) =>
      b.setAttribute("aria-pressed", b.getAttribute("data-media-pick") === type ? "true" : "false"));
    fileInput.accept = ACCEPT[type] || "";
    linkField.hidden = type !== "link";
    dropzone.hidden = type === "link";
    dropTitle.textContent = DROP_TITLE[type] || DROP_TITLE.video;
    updatePreview();
  }
  root.querySelectorAll("[data-media-pick]").forEach((b) =>
    b.addEventListener("click", () => setMediaType(b.getAttribute("data-media-pick"))));

  function pickFile(file) {
    if (!file) return;
    const type = form.elements.mediaType.value;
    const limitMB = LIMITS[type] || 10;
    if (file.size > limitMB * 1024 * 1024) {
      say("文件超过 " + limitMB + "MB，没有选上。" + (LIMIT_LABEL[type] || "") + "；请压缩后再传，或改用链接形式发布。");
      return;
    }
    if (type !== "link" && !file.type.startsWith(type === "image" ? "image/" : type + "/")) {
      say("这个文件和所选形式对不上，换一个文件或换一种形式。");
      return;
    }
    pickedFile = file;
    dropzone.classList.add("has-file");
    dropTitle.textContent = "已选：" + file.name + "（" + Math.max(1, Math.round(file.size / 1024)) + " KB）点这里可以换一个";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    updatePreview();
  }
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
  ["dragenter", "dragover"].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove("is-over"); }));
  dropzone.addEventListener("drop", (e) => pickFile(e.dataTransfer.files && e.dataTransfer.files[0]));
  fileInput.addEventListener("change", () => pickFile(fileInput.files && fileInput.files[0]));

// ---- template library: 点选填空，已写内容不覆盖 ----
const T = (kind, domain, title, summary, heading, materials, body) =>
({ kind, domain, title, summary, heading, materials, body});
const TEMPLATES = {
course: T("course", "", "【技能名】入门：从零到能自己做一遍", "用【几节/几次】把【技能】讲清：适合谁、准备什么、每一步怎么做、怎么算学会。", "第一节：先把全貌看清",
"适合谁：【零基础/有一点基础】，每周能拿出【时长】。\n开始前准备：【工具/材料】，没有的话可用【替代】。",
"这门小课解决什么：学完能独立完成【成果】。\n\n步骤：\n1. 【第一步：做什么，做到什么样算对】\n2. 【第二步】\n3. 【第三步】\n\n常见坑：\n- 【新手最容易错在哪，怎么避开】\n- 【另一个坑】\n\n成果验收：能不看教程完成【成果】，并说清【关键判断】，就算过关。\n\n进阶下一步：【下一节/更难的练习/可以交换的技能】。"),
insight: T("insight", "", "我学【技能】踩过的坑，和后来想通的事", "练了【多久】之后的一次复盘：原来卡在哪、改了什么、现在怎么做。", "先说结论",
"适合谁：正在学【技能】、卡在【阶段】的人。\n开始前准备：不用准备，带着你的问题看就行。",
"先说结论：【一句话说清最想分享的经验】。\n\n我原来怎么做：【原来的做法和结果】。\n\n卡住的地方：【具体场景，越具体越好】。\n\n后来改了什么：\n1. 【改动一，改完有什么变化】\n2. 【改动二】\n\n常见坑：\n- 【别重蹈的覆辙】\n\n成果验收：现在我能【做到的事】；你试一周，看【可观察的变化】。\n\n进阶下一步：【我接下来想练的，也欢迎你来交换经验】。"),
work: T("work", "", "作品：【作品名】", "【一句话说清这是什么、用了多久、想表达什么】。", "这件作品是怎么做出来的",
"适合谁：喜欢【领域】、想自己动手试的人。\n开始前准备：【主要材料/工具】。",
"成品先看：【描述成品，或说明视频/图片里看什么】。\n\n材料工具：\n- 【材料一，规格/花费】\n- 【工具一】\n\n步骤：\n1. 【第一步】\n2. 【第二步】\n3. 【第三步，关键细节】\n\n常见坑：\n- 【做的时候翻过什么车，怎么救回来】\n\n成果验收：【做到什么程度算完成；和原作/目标差在哪】。\n\n进阶下一步：【下一件想做的，或想跟谁学什么】。"),
sewing: T("course", "craft", "缝纫改衣：【改裤脚/补破洞/改腰围】自己动手", "不用缝纫机也能【改好一件衣服】：量、裁、缝、收尾，一次讲清。", "先量好，再下针",
"适合谁：零基础，想省改衣钱、衣服合身一点。\n开始前准备：针线（颜色接近布料）、剪刀、粉笔或别针、卷尺、熨斗。",
"时长：第一次约【40分钟】，熟练后【20分钟】。\n\n材料工具：\n- 针、线、剪刀、别针、卷尺\n- 【布料/松紧带/扣子，如需要】\n\n步骤：\n1. 穿上身量好位置，别针固定，脱下再量一遍【留几厘米】。\n2. 【裁剪/折边：留缝份多少】。\n3. 【针法：平针/回针，针距多少】，边缝边对齐。\n4. 收尾藏线头，熨平，试穿检查。\n\n常见坑：\n- 量的时候没留活动量，坐下就紧。\n- 线色差太多，缝线很显眼。\n\n成果验收：穿上【活动自如、缝线不歪、洗一次不脱线】。\n\n进阶下一步：【改腰围/换拉链/做一个小布包】。"),
baby: T("insight", "care", "带娃日常：【月龄】宝宝的【哄睡/喂养/作息】，我这样安排", "【月龄】阶段真实的一天：几点做什么、哭闹怎么排查、哪些不用焦虑。", "先说我们家的一天",
"适合谁：【月龄相近】的新手爸妈。\n开始前准备：不用准备，这是经验分享，不是医疗建议；不适请就医。",
"宝宝情况：【月龄、喂养方式、性格特点】。\n\n一天的安排：\n- 【时间】：【做什么】\n- 【时间】：【做什么】\n- 【时间】：【做什么】\n\n哭闹排查顺序：【饿了→尿布→困了→胀气→要抱】，我通常先看【信号】。\n\n常见坑：\n- 【跟风买了没用的东西】\n- 【把偶然当规律，越调整越乱】\n\n成果验收：【作息稳了/夜醒少了/大人能轮流休息】，持续【几天】算稳定。\n\n进阶下一步：【下个阶段想尝试的；欢迎同月龄爸妈交换经验】。"),
babyfood: T("course", "cooking", "宝宝辅食：【月龄】的【食物名】，细腻不呛", "【月龄】能吃的【食物】：选材、蒸煮、打泥、储存，一次做【几顿】。", "选材和处理",
"适合谁：刚加辅食、怕呛怕过敏的爸妈。\n开始前准备：辅食机或研磨碗、蒸锅、密封盒；新食材先少量试【3天】看反应。",
"时长：约【30分钟】，一次做【3顿】冷冻。\n\n材料工具：\n- 【食材及用量】\n- 【水/母乳/配方奶，调稀稠】\n\n步骤：\n1. 【清洗去皮去籽】。\n2. 蒸【几分钟】到筷子一戳就烂。\n3. 打泥到【酸奶状/带小颗粒】，按月龄调整。\n4. 分装冷冻，吃前彻底加热、晾到温热。\n\n常见坑：\n- 一次加好几种新食材，过敏分不清是谁。\n- 太稠宝宝咽不下，太稀没营养。\n\n成果验收：宝宝【愿意吃、不呛咳、无皮疹腹泻】，大便【正常】。\n\n进阶下一步：【下一种食材/从泥过渡到碎末】。"),
mealprep: T("course", "cooking", "一周备菜：【2小时】备好【5天】的饭", "周末一次采购切配分装，工作日【15分钟】出菜，菜单和保存方法都在这。", "先定菜单，再买菜",
"适合谁：上班族、带娃家庭，不想天天买菜。\n开始前准备：密封盒若干、保鲜袋、标签笔；冰箱冷藏【4℃】左右。",
"时长：采购【40分钟】+切配分装【80分钟】。\n\n本周菜单：\n- 周一【菜】、周二【菜】、周三【菜】、周四【菜】、周五【菜】\n\n步骤：\n1. 按菜单列采购单，肉类按顿分装冷冻。\n2. 蔬菜【洗/不洗】分装，叶菜垫纸巾吸水。\n3. 【葱姜蒜/料汁】提前备好，贴日期标签。\n4. 每天提前一晚把肉移到冷藏解冻。\n\n常见坑：\n- 叶菜洗了再存，烂得更快。\n- 备太多吃不完，反而浪费。\n\n成果验收：一周【没点外卖/只买一次菜】，食材【无明显浪费】。\n\n进阶下一步：【下周菜单轮换/加入汤品冷冻】。"),
homecook: T("course", "cooking", "家常菜：【菜名】，下饭又稳", "【几人份】的【菜名】：火候、调味顺序、怎么判断熟了。", "备料",
"适合谁：新手下厨，想做一道拿得出手的菜。\n开始前准备：【主料】、【调料】，提前全部备好再开火。",
"时长：备料【10分钟】+烹饪【15分钟】。\n\n材料工具：\n- 【主料用量】\n- 【调料用量，勺/克】\n\n步骤：\n1. 【处理主料：切法、腌制多久】。\n2. 热锅【油温判断】，下【什么】炒到【状态】。\n3. 【调味顺序：先什么后什么】。\n4. 出锅前【收汁/勾芡/撒什么】。\n\n常见坑：\n- 【肉老/出水/糊锅的原因和解法】\n\n成果验收：【色泽、口感、咸淡】达到【标准】，家人【评价】。\n\n进阶下一步：【同类菜/换个主料的变体】。"),
care: T("insight", "care", "收纳养护：【衣柜/厨房/阳台】整理完，找东西快一倍", "花【一个下午】把【空间】理顺：分类、取舍、定位，附维持方法。", "先全部拿出来",
"适合谁：东西越堆越多、找东西靠翻的人。\n开始前准备：垃圾袋、捐赠箱、收纳盒【几个】、标签。",
"时长：【2-3小时】，建议分【两次】做完。\n\n步骤：\n1. 全部拿出来，按【类别】分堆。\n2. 取舍标准：【一年没用/重复/坏了】就处理掉。\n3. 按使用频率定位：常用的【放哪】，低频的【放哪】。\n4. 贴标签，拍一张全景照存手机。\n\n常见坑：\n- 先买收纳盒再整理，盒子比东西还占地方。\n- 一次想全屋搞定，中途放弃更乱。\n\n成果验收：找【某样东西】【1分钟】内拿到，台面【保持空】一周。\n\n进阶下一步：【下一个空间/每月15分钟复位习惯】。"),
swim: T("course", "body", "游泳入门：从怕水到【游完25米】", "【蛙泳/自由泳】入门路径：呼吸、漂浮、蹬腿、换气，分【几次】练。", "先学会呼吸和漂浮",
"适合谁：怕水、零基础，或会游但换气乱。\n开始前准备：泳衣泳镜泳帽；选有救生员的泳池，不独自去野外水域。",
"时长：每次【45分钟】，一周【2-3次】，约【4周】见效。\n\n步骤：\n1. 水中呼吸：【扶边下沉吐气、抬头吸气】，练到不慌。\n2. 漂浮站立：【抱膝漂、伸展漂】，会自己站起来。\n3. 【蹬腿/划手】分解练习，扶板练【几组】。\n4. 配合换气：【节奏口诀】，先游【10米】再加长。\n\n常见坑：\n- 抬头太高，身体下沉。\n- 憋气不吐，换气来不及。\n\n成果验收：不间断游【25米】，换气【不呛水】，能自己靠边休息。\n\n进阶下一步：【另一种泳姿/转身/长距离耐力】。"),
mantis: T("course", "body", "拳法钩手：【勾搂采手】的练法和用法", "八步螳螂拳【钩手】：姿态、发力、单练、喂招，慢练先于快打。", "先把姿态站对",
"适合谁：有【站桩/基本功】基础，想把手型练准的人。\n开始前准备：平底鞋、空地；手腕不适先停，找老师当面纠正。",
"时长：每次【20分钟】，慢练为主。\n\n步骤：\n1. 姿态：【步型、重心、手型五指如何收】。\n2. 轨迹：【内旋做搂的路线，肘腕先后】，慢速【20次】。\n3. 发力：【腰胯带动，力到指尖】，快慢交替。\n4. 喂招：同伴【直拳/抓腕】，用钩手【化解并控制】。\n\n常见坑：\n- 只用手腕甩，肩肘僵硬。\n- 贪快，轨迹变形。\n\n成果验收：慢练轨迹【圆顺不断】，喂招【十次成功八次】，手腕【不酸痛】。\n\n进阶下一步：【连环钩搂/与步法配合/器械入门】。"),
instrument: T("course", "music", "乐器练习：【乐器】每天【30分钟】怎么练", "把练习拆成热身、基本功、曲目、复盘四块，【几周】看到变化。", "先定这周的目标",
"适合谁：自学【乐器】、练了很久没进步的人。\n开始前准备：乐器、节拍器、练习本或录音手机。",
"时长：每天【30分钟】，分四段。\n\n步骤：\n1. 热身【5分钟】：【音阶/长音/手指操】，慢而准。\n2. 基本功【10分钟】：这周只攻【一个难点】，节拍器从【速度】起。\n3. 曲目【10分钟】：分句练，错处停下来单独循环。\n4. 复盘【5分钟】：录一遍，记下【今天最卡的一处】。\n\n常见坑：\n- 从头到尾弹十遍，错误也练熟了。\n- 只加速不听音色。\n\n成果验收：一周后录音对比，【难点速度/准确率】有可见进步。\n\n进阶下一步：【下一首曲目/找人合奏/请老师听一次】。"),
fitness: T("course", "body", "居家锻炼：【目标】的【4周】计划", "不用器械，在家练【部位/体能】：动作、组数、休息、怎么加量。", "先测一下现在的水平",
"适合谁：久坐、没时间去健身房的人。\n开始前准备：瑜伽垫、水杯；关节疼痛或孕期先咨询医生。",
"时长：每次【25分钟】，一周【3次】。\n\n动作与组数：\n1. 【动作一】×【次数】，休息【秒】\n2. 【动作二】×【次数】\n3. 【动作三】×【次数】，共【3轮】\n\n常见坑：\n- 动作变形硬撑次数。\n- 天天练同一部位不休息。\n\n成果验收：【4周】后【次数/围度/爬楼气喘】改善【多少】，无关节疼痛。\n\n进阶下一步：【加负重/进阶动作/加入有氧日】。"),
video: T("work", "media", "拍照剪辑：用手机拍出【主题】的【1分钟】短片", "从拍摄到成片：机位、光线、剪辑节奏、字幕音乐，手机全搞定。", "先想好一句话主题",
"适合谁：想记录生活/发作品、只用手机的人。\n开始前准备：手机、三脚架（或书堆）、剪辑软件【名称】。",
"时长：拍摄【30分钟】+剪辑【40分钟】。\n\n步骤：\n1. 主题一句话：【这条片子想让人记住什么】，列【5个】镜头清单。\n2. 拍摄：【机位高度、光线方向、每镜头多拍3秒】。\n3. 粗剪：按【顺序】拼，删掉【拖沓部分】。\n4. 精修：字幕【字号位置】、音乐【音量压到人声下】、封面帧。\n\n常见坑：\n- 竖屏横屏混拍，后期裁切糊。\n- 音乐盖过人声。\n\n成果验收：成片【1分钟】内，陌生人看完能复述【主题】，画面【不抖不糊】。\n\n进阶下一步：【系列选题/尝试转场/学调色】。"),
travel: T("insight", "travel", "旅行攻略：【目的地】【几天】，不赶路的走法", "【目的地】真实行程：住哪、怎么走、花多少、哪些景点值得去。", "先说适不适合你",
"适合谁：【带老人/带娃/第一次去】的人。\n开始前准备：证件、【预约事项】、舒适的鞋。",
"行程：\n- 第1天：【地点—地点，交通方式，耗时】\n- 第2天：【地点—地点】\n- 第3天：【地点—地点】\n\n花费：交通【金额】、住宿【金额/晚】、吃【金额/天】，合计约【总价】。\n\n常见坑：\n- 【网红店排队/景点闭馆日/交通末班车】\n\n成果验收：全程【没赶路、没踩大坑】，最推荐【一处】，可跳过【一处】。\n\n进阶下一步：【周边延伸路线/下次想去的季节】。"),
craft: T("work", "craft", "手工造物：做一个【成品名】", "用【材料】做【成品】：图纸尺寸、步骤、成本，适合送人或自用。", "先看成品和尺寸",
"适合谁：喜欢动手、想做礼物的人。\n开始前准备：【材料清单及花费】、【工具】。",
"时长：约【2小时】，可分两次。\n\n材料工具：\n- 【材料一，规格】\n- 【工具一】\n\n步骤：\n1. 【裁切/成型，尺寸】。\n2. 【组装顺序，粘/缝/钉】。\n3. 【打磨上色收尾】。\n\n常见坑：\n- 尺寸没留余量，装不上。\n- 胶没干就移动，歪了。\n\n成果验收：成品【尺寸/承重/外观】达标，送人【反馈】。\n\n进阶下一步：【改尺寸做系列/换材料试效果】。"),
garden: T("course", "garden", "阳台园艺：种【植物】，从播种到收获", "阳台种【植物】全周期：盆土、光照、浇水、施肥、防虫。", "先看你的阳台条件",
"适合谁：阳台党、新手，怕种啥死啥。\n开始前准备：盆【口径】、营养土、种子/苗、喷壶。",
"时长：播种【20分钟】，日常每天【5分钟】。\n\n步骤：\n1. 播种/移栽：【深度、间距】，浇透定根水。\n2. 光照：每天【几小时】直射，不够就【补光/挪位】。\n3. 浇水：【见干见湿】，手指插土【2厘米】干了再浇。\n4. 施肥防虫：【频率和用量】，虫害先【物理清除】。\n\n常见坑：\n- 天天浇水烂根。\n- 盆太小，根挤满长不大。\n\n成果验收：【发芽率/收获量/开花】，全程【没用农药】。\n\n进阶下一步：【留种/扩种第二盆/堆肥】。"),
language: T("course", "language", "语言学习：【语言】每天【20分钟】的坚持法", "不背单词表：听、说、读、记四件小事轮着做，【3个月】开口。", "先定一个小目标",
"适合谁：学过又放下、开口就卡的人。\n开始前准备：手机、【听力材料/应用】、笔记本。",
"时长：每天【20分钟】，碎片时间也行。\n\n步骤：\n1. 听【5分钟】：【材料】，听不懂也先跟读。\n2. 说【5分钟】：自言自语描述【今天做的事】，录下来。\n3. 读【5分钟】：【短文/歌词】，只查挡路的词。\n4. 记【5分钟】：把今天卡住的【3句】写下来，明天复习。\n\n常见坑：\n- 只背单词不开口。\n- 材料太难，三天放弃。\n\n成果验收：【3个月】后能【自我介绍+聊日常5分钟】，录音对比明显。\n\n进阶下一步：【找语伴/看无字幕片段/考级目标】。"),
};
function applyTemplate(key, btn) {
const t = TEMPLATES[key];
if (!t) return;
const setIfEmpty = (name, val) => { const el = form.elements[name]; if (el &&!el.value.trim()) el.value = val;};
const append = (name, val) => { const el = form.elements[name]; if (!el) return;
el.value = el.value.trim()? el.value.replace(/\n*$/, "\n\n") + val: val;};
setIfEmpty("title", t.title); setIfEmpty("summary", t.summary); setIfEmpty("heading", t.heading);
if (t.kind) form.elements.kind.value = t.kind;
if (t.domain &&!form.elements.domain.value) { form.elements.domain.value = t.domain; domainBinder.apply("");}
append("materials", t.materials); append("body", t.body);
root.querySelectorAll("[data-template]").forEach((b) =>
b.setAttribute("aria-pressed", b === btn? "true": "false"));
say("模板已填好，把里的空换成你的话就行。已写的内容没有被覆盖。");
form.elements.body.focus(); saveDraft(); updatePreview();
}
root.querySelectorAll("[data-template]").forEach((b) =>
b.addEventListener("click", () => applyTemplate(b.getAttribute("data-template"), b)));

  // ---- template chips ----
  const CHIPS = {
    steps: { field: "body", text: "步骤：\n1. \n2. \n3. \n" },
    materials: { field: "materials", text: "材料清单：\n- \n- \n" },
    pitfalls: { field: "body", text: "\n常见坑：\n- \n" },
    audience: { field: "materials", text: "适合谁：\n开始前准备：\n" },
    check: { field: "body", text: "\n成果验收：做到【什么程度】算学会，【怎么自查】。\n" },
    next: { field: "body", text: "\n进阶下一步：【下一步练什么/想跟谁交换什么】。\n" },
  };
  root.querySelectorAll("[data-template-chip]").forEach((b) =>
    b.addEventListener("click", () => {
      const chip = CHIPS[b.getAttribute("data-template-chip")];
      if (!chip) return;
      const el = form.elements[chip.field];
      el.value = (el.value ? el.value.replace(/\n*$/, "\n") : "") + chip.text;
      el.focus(); saveDraft(); updatePreview();
    }));

  // ---- draft autosave (text only, this device) ----
  const DRAFT_FIELDS = ["title", "kind", "summary", "heading", "body", "materials", "mediaUrl", "mediaType"];
  function saveDraft() {
    try {
      const d = {};
      DRAFT_FIELDS.forEach((f) => { d[f] = form.elements[f].value; });
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (e) {}
  }
  function restoreDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (!d) return;
      DRAFT_FIELDS.forEach((f) => { if (typeof d[f] === "string" && d[f]) form.elements[f].value = d[f]; });
      if (d.mediaType) setMediaType(d.mediaType);
      if (d.title || d.body) say("已恢复这台设备上没发完的草稿文字，文件需要重新选择。");
    } catch (e) {}
  }
  form.addEventListener("input", () => { saveDraft(); updatePreview(); });

  // ---- live preview ----
  const pvMedia = root.querySelector("[data-preview-media]");
  function updatePreview() {
    root.querySelector("[data-preview-title]").textContent = form.elements.title.value.trim() || "你的标题会出现在这里";
    root.querySelector("[data-preview-summary]").textContent = form.elements.summary.value.trim() || "简介会出现在这里。";
    const kindLabel = { course: "课程", insight: "心得", work: "作品" }[form.elements.kind.value] || "课程";
    const typeLabel = { video: "视频", image: "图文", audio: "音频", link: "链接" }[form.elements.mediaType.value] || "";
    root.querySelector("[data-preview-meta]").textContent = "你 · " + kindLabel + (typeLabel ? " · " + typeLabel : "");
    const pvBody = root.querySelector("[data-preview-body]");
    if (pvBody) { const b = form.elements.body.value.trim(); const m = form.elements.materials.value.trim();
      pvBody.textContent = [m, b].filter(Boolean).join("\n\n"); }
    pvMedia.replaceChildren();
    if (pickedFile && previewUrl) {
      const type = form.elements.mediaType.value;
      if (type === "image") pvMedia.append(h("img", { src: previewUrl, alt: "" }));
      else if (type === "video") { const v = h("video", { src: previewUrl, controls: "" }); pvMedia.append(v); }
      else if (type === "audio") { const a = h("audio", { src: previewUrl, controls: "" }); pvMedia.append(a); }
    } else if (form.elements.mediaType.value === "link" && form.elements.mediaUrl.value.trim()) {
      pvMedia.append(h("p", { text: "链接：" + form.elements.mediaUrl.value.trim() }));
    }
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] || "");
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!window.HuashanhuAuth.session()) { say("请先完成邀请登录。没有写入。"); return; }
    if (!window.HuashanhuCloud.configured()) { say("CloudBase 云函数地址还没填写。这次没有写入数据库。"); return; }
    const chosen = domainBinder.read();
    const place = taxonomy.placement(chosen.domain, chosen.sub);
    if (!place) { say(chosen.domain ? "这个项目还要选一个子项目。没有写入。" : "先选择项目。没有写入。"); return; }
    const mediaType = form.elements.mediaType.value;
    let mediaFile = null;
    let mediaUrl = "";
    if (mediaType === "link") {
      mediaUrl = form.elements.mediaUrl.value.trim();
      if (!/^https?:\/\//.test(mediaUrl)) { say("链接形式要填一个 http 或 https 开头的作品链接。没有写入。"); return; }
    } else if (pickedFile) {
      say("正在直传云存储…0%");
      const signed = await window.HuashanhuCloud.signUpload({ name: pickedFile.name, mime: pickedFile.type, size: pickedFile.size });
      if (!signed.ok) { say(signed.message || "没有拿到上传签名，内容没有写入。"); return; }
      const putOk = await new Promise((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signed.data.uploadUrl);
        xhr.setRequestHeader("Content-Type", pickedFile.type);
        xhr.upload.onprogress = (e) => { if (e.lengthComputable) say("正在直传云存储…" + Math.round(e.loaded / e.total * 100) + "%"); };
        xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
        xhr.onerror = () => resolve(false);
        xhr.send(pickedFile);
      });
      if (!putOk) { say("文件直传云存储失败，内容没有写入。网络稳了再试，或压缩后传、改用链接形式。"); return; }
      mediaFile = signed.data.mediaFile;
      mediaUrl = mediaFile.url || "";
    }
    const course = {
      title: form.elements.title.value.trim(),
      kind: form.elements.kind.value,
      domain: place.domain,
      sub: place.sub,
      summary: form.elements.summary.value.trim(),
      template: "text",
      materials: form.elements.materials.value.trim(),
      mediaType: mediaType,
      mediaUrl: mediaUrl,
      mediaFile: mediaFile,
      chapters: [{ heading: form.elements.heading.value.trim(), body: form.elements.body.value.trim() }],
    };
    say("正在发布…");
    const result = await window.HuashanhuCloud.publishCourse(course);
    if (!result.ok) { say(result.message || "没有写入。"); return; }
    const points = result.data.pointsAwarded ? "已记 +" + result.data.pointsAwarded + " 分。" : "这条没有加分（同标题重复或今日发分已达上限）。";
    say("已发布到社区，编号 " + result.data.id + "。" + points + "点上方「回社区看全部项目」就能看到。");
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    pickedFile = null;
    dropzone.classList.remove("has-file");
    form.reset();
    domainBinder.apply("");
    setMediaType("video");
    updatePreview();
    loadCatalog();
  });

  async function loadCatalog() {
    if (!list) return;
    list.replaceChildren();
    if (!window.HuashanhuCloud.configured()) {
      list.append(h("p", { class: "empty-note", text: "CloudBase 云函数地址还没填写，所以这里还没有服务器上的课程目录。" }));
      return;
    }
    const result = await window.HuashanhuCloud.listCourses();
    if (!result.ok) {
      list.append(h("p", { class: "empty-note", text: result.message || "没有读到 CloudBase 目录。" }));
      return;
    }
    const courses = (result.data && result.data.courses) || [];
    if (!courses.length) return;
    const THUMB_COLORS = { music: "#8ecfc8", body: "#d8b26a", art: "#c9a0b8", mind: "#b3a6d9", medicine: "#9fc9a8", esoteric: "#a79bc9", philosophy: "#cbb98a", travel: "#93b8d8", cooking: "#a8c686", digital: "#8fb6c9", media: "#d8a0a0", craft: "#c9a0b8", language: "#a0c9b8", business: "#b8b0a0", care: "#c9b8a0", tradition: "#c9a87a", finance: "#9db8a6", law: "#a8b0c0", garden: "#a8c686" };
    courses.forEach((course) => {
      const link = h("a", { href: "course.html?id=" + encodeURIComponent(course.id), text: course.title || "未命名" });
      const domainLabel = taxonomy.label(course.domain, course.sub);
      const ownerSide = taxonomy.sideOf(course.domain);
      const pathLabel = (ownerSide ? ownerSide.label + " / " : "") + domainLabel;
      const thumb = h("div", { class: "card-thumb", style: "--c:" + (THUMB_COLORS[course.domain] || "#8ecfc8"), "aria-hidden": "true" },
        h("span", { text: domainLabel.split(" / ")[0] || "社区" }));
      if (course.mediaType === "image" && course.mediaUrl) {
        thumb.insertBefore(h("img", { src: course.mediaUrl, alt: "", loading: "lazy" }), thumb.firstChild);
      }
      const card = h(
        "article",
        { class: "course-card", "data-filter-card": true, "data-kind": course.kind || "course",
          "data-side": ownerSide ? ownerSide.id : "", "data-domain": course.domain || "",
          "data-sub": course.sub || "",
          "data-search": [pathLabel, course.title || "", course.summary || ""].join(" ") },
        thumb,
        h("p", { class: "badge", text: (course.kind === "course" ? "课程" : course.kind === "work" ? "作品" : "心得") + (course.mediaType && course.mediaType !== "text" ? " · " + ({ video: "视频", image: "图文", audio: "音频", link: "链接" }[course.mediaType] || "") : "") }),
        h("h3", {}, link),
        h("p", { text: course.summary || "没有简介。" }),
        h("p", { class: "meta", text: [pathLabel, course.authorName || "受邀成员", course.kind==="course"?"目录公开，开始学习扣1分永久可看":"目录公开，正文需要邀请登录"].join(" · ") }),
      );
      list.append(card);
    });
    document.dispatchEvent(new CustomEvent("huashanhu-catalog-loaded"));
  }

  restoreDraft();
  updatePreview();
  loadCatalog();
})();
