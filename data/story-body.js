/* 无字身体语言的回应数据（玩法见 js/body.js）。
   只做可选反馈：记一笔“见过几次”和心情符号，不改旗标、物品、主线与结局。
   每条回应的目标四选一：
     npc   附近 2 格内的居民 / 动物（G.STORY.npcs 的 id）
     prop  同一地图上 1 格内的物件种类（map + prop，种类须在该地图 props 里）
     area  所在区域（map + area，区域名须在该地图 areas 里）
     只写 map   整张地图（多用于室内）
   匹配优先级：居民 > 物件 > 区域 > 整张地图；都没有时，附近的居民给一句通用的回应（不记录）。
   mood：warm ♥ 温暖、glad ♪ 高兴、calm ～ 安静、curious ？ 好奇。可选 if 条件，语法同剧本。 */
G.BODY = {
  poses: [
    { id: 'sit', name: '坐下', life: 1.6 },
    { id: 'paw', name: '抬爪', life: 1.2 },
    { id: 'wag', name: '摇尾', life: 1.3 },
    { id: 'woof', name: '轻吠', life: 0.9 },
  ],
  moods: { warm: '♥', glad: '♪', calm: '～', curious: '？' },
  props: { well: '水井', bowl: '水碗', busstop: '车站牌', mailbox: '邮筒' },
  generic: { sit: '看着你坐好，点了点头。', paw: '弯腰碰了碰你的爪子。', wag: '被你的尾巴逗笑了。', woof: '朝你这边望了一眼。' },
  reactions: [
    // 居民与动物
    { id: 'xiaowu_sit', npc: 'xiaowu', pose: 'sit', mood: 'glad', text: '小吴揉揉你的耳朵：“坐得真端正，比我刚来时还像个邮差。”' },
    { id: 'xiaowu_wag', npc: 'xiaowu', pose: 'wag', mood: 'warm', text: '小吴笑出声：“尾巴摇成小风车了。走吧，信还等着呢。”' },
    { id: 'cat_sit', npc: 'cat', pose: 'sit', mood: 'calm', text: '煤球在你身边也坐下，尾巴一圈圈绕住前爪。' },
    { id: 'cat_paw', npc: 'cat', pose: 'paw', mood: 'warm', text: '煤球犹豫了一下，用肉垫轻轻碰了碰你的爪尖。' },
    { id: 'cat_wag', npc: 'cat', pose: 'wag', mood: 'curious', text: '煤球盯着你的尾巴，爪子在地上悄悄挪了挪。' },
    { id: 'cat_woof', npc: 'cat', pose: 'woof', mood: 'curious', text: '煤球耳朵一抖，跳开半步，又装作若无其事地舔爪子。' },
    { id: 'hai_sit', npc: 'hai', pose: 'sit', mood: 'calm', text: '老海往船帮上一靠：“坐吧，潮水还早。”' },
    { id: 'hai_woof', npc: 'hai', pose: 'woof', mood: 'glad', text: '老海哼了一声：“小声点，鱼都让你吓跑了。”嘴角却翘着。' },
    { id: 'lin_paw', npc: 'lin', pose: 'paw', mood: 'warm', text: '林阿姨弯下腰，握了握你的爪子：“爪子凉了，回头给你留块面包边。”' },
    { id: 'lin_sit', npc: 'lin', pose: 'sit', mood: 'calm', text: '林阿姨看了你一会儿，轻轻吐了口气，又笑了。' },
    { id: 'qian_wag', npc: 'qian', pose: 'wag', mood: 'glad', text: '钱叔从摊子后头探出头：“摇也没用，今天没有火腿肠……好吧，就一小截。”' },
    { id: 'teacher_sit', npc: 'teacher', pose: 'sit', mood: 'glad', text: '王老师推推眼镜：“坐姿标准，可以给孩子们当示范。”' },
    { id: 'yu_paw', npc: 'yu', pose: 'paw', mood: 'warm', text: '小雨跟你击了个掌，小声说：“这是我们的暗号，谁也不告诉。”' },
    { id: 'yu_wag', npc: 'yu', pose: 'wag', mood: 'glad', text: '小雨跟着你的尾巴转了半圈，咯咯笑出声。' },
    { id: 'chen_sit', npc: 'chen', pose: 'sit', mood: 'calm', text: '陈师傅没抬头，只把手边的工具往旁边挪了挪，给你腾出一块地方。' },
    { id: 'su_paw', npc: 'su', pose: 'paw', mood: 'warm', text: '苏婆婆握住你的爪子，掌心很暖，像捂着一封旧信。' },
    { id: 'su_sit', npc: 'su', pose: 'sit', mood: 'calm', text: '苏婆婆拄着拐杖站了一会儿：“不急，咱们都慢慢来。”' },
    { id: 'mu_wag', npc: 'mu', pose: 'wag', mood: 'glad', text: '阿木摸出铅笔，在手背上飞快地勾了几笔你摇尾巴的样子。' },
    { id: 'jie_woof', npc: 'jie', pose: 'woof', mood: 'glad', text: '阿杰也学着叫：“汪！”你们俩把广场上的鸽子惊起了一小片。' },
    { id: 'jie_wag', npc: 'jie', pose: 'wag', mood: 'glad', text: '阿杰原地蹦了两下：“再跑一圈？就一圈！”' },
    { id: 'liu_sit', npc: 'liu', pose: 'sit', mood: 'warm', text: '刘奶奶从口袋里摸出一小块饼干，放在你面前。' },
    { id: 'nurse_sit', npc: 'nurse', pose: 'sit', mood: 'calm', text: '何护士竖起一根手指“嘘”，又冲你比了个大拇指。' },
    { id: 'zhou_sit', npc: 'zhou', pose: 'sit', mood: 'warm', text: '你在轮椅边坐下。老周的手慢慢落到你头顶，停了很久。' },
    { id: 'zhou_paw', npc: 'zhou', pose: 'paw', mood: 'warm', text: '你把爪子搭上轮椅扶手。老周低头看你，眼睛一点点弯起来。' },
    { id: 'tang_woof', npc: 'tang', pose: 'woof', mood: 'glad', text: '唐伯拄着拐杖笑：“好嗓子，比雾笛还亮。”' },
    { id: 'alan_sit', npc: 'alan', pose: 'sit', mood: 'curious', text: '阿兰把一颗松果放在你面前：“林子里的狗都这么坐着听风。”' },
    // 物件
    { id: 'well_woof', map: 'town', prop: 'well', pose: 'woof', mood: 'curious', text: '井底传来一声很轻的回音，比你自己的声音还小。' },
    { id: 'bowl_sit', map: 'town', prop: 'bowl', pose: 'sit', mood: 'warm', text: '你在水碗前坐好。碗沿有一圈浅浅的牙印，是很多年前留下的。' },
    { id: 'busstop_sit', map: 'town', prop: 'busstop', pose: 'sit', mood: 'calm', text: '你在站牌下坐好，像在等一班很久没来的车。' },
    { id: 'mailbox_paw', map: 'town', prop: 'mailbox', pose: 'paw', mood: 'glad', text: '你用爪子拍了拍邮筒，铁皮闷闷地“咚”了一声。' },
    // 区域
    { id: 'dock_sit', map: 'town', area: '码头', pose: 'sit', mood: 'calm', text: '海风把咸味吹到鼻尖。你坐在码头边，听木桩下的水一下一下拍着。' },
    { id: 'plaza_wag', map: 'town', area: '中心广场', pose: 'wag', mood: 'glad', text: '路过的人放慢脚步，冲你笑了笑。' },
    { id: 'slope_sit', map: 'town', area: '花坡', pose: 'sit', mood: 'calm', text: '花坡上的草被风压低又弹起，几缕绒毛擦过你的耳朵。' },
    { id: 'beach_woof', map: 'town', area: '东滩', pose: 'woof', mood: 'curious', text: '浪头把你的声音卷走了，远处一只海鸥应了一声。' },
    { id: 'cape_sit', map: 'town', area: '灯塔岬', pose: 'sit', mood: 'calm', text: '你望着海面。灯塔静静立着，像在替谁守着。' },
    { id: 'tower_woof', map: 'town', area: '钟楼', pose: 'woof', mood: 'curious', text: '钟楼底下荡开一点回声，鸽子扑棱棱飞上檐角。' },
    { id: 'pond_paw', map: 'woods', area: '林中小池', pose: 'paw', mood: 'curious', text: '你用爪子碰了碰水面，波纹一圈圈荡开，几尾小鱼散了又聚。' },
    { id: 'hollow_wag', map: 'woods', area: '树洞空地', pose: 'wag', mood: 'glad', text: '老樟树的叶子沙沙响，像在回应你的尾巴。' },
    // 室内
    { id: 'post_sit', map: 'post_in', pose: 'sit', mood: 'warm', text: '邮局的木地板吱呀一声。你坐在老位置上，阳光刚好照到这里。' },
    { id: 'lighthouse_woof', map: 'lighthouse_in', pose: 'woof', mood: 'curious', text: '你的声音顺着螺旋楼梯一路往上爬，过了好久才落下来。' },
    { id: 'cottage_wag', map: 'cottage_in', pose: 'wag', mood: 'calm', text: '炉子上的水壶轻轻响着，屋里暖烘烘的。' },
  ],
};
