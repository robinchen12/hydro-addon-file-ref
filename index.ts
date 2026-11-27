import { Context } from 'hydrooj';

/**
 * file-ref —— 让「附件引用」`file://文件名` 在**所有容器页面**上都能用
 *
 * 一、`file://` 是什么
 *   它不是链接，是 Hydro 的「附件引用」写法：在题目/比赛/作业/训练里点附件预览，
 *   弹窗「复制链接」复制出来的就是它（提示语是 "Reference link copied"，不是 "Download link"）。
 *   它不是 URL —— 渲染时会被原样塞进 `<img src>` / `<video><source src>`，
 *   浏览器会当成「本机磁盘文件」去找，所以图片不显示、视频也播不了。
 *   官方约定见 `ui-default/templates/wiki_help.html`：
 *   「在题目/比赛/作业/训练中，可使用 `file://文件名` 的链接格式引用对应的附件。（推荐）」
 *
 * 二、Hydro 自己已经覆盖了哪些（逐个核过源码，别重复做）
 *   | 位置                       | 前缀                        | 出处 |
 *   | 题目题面 pdoc.content      | `./<pid>/file/`             | handler/problem.ts:386（还会先查 additional_file） |
 *   | 比赛正文 tdoc.content      | `./<tid>/file/public/`      | handler/contest.ts:184 |
 *   | 作业正文 tdoc.content      | `./<tid>/file/public/`      | handler/homework.ts:112 |
 *   | 训练简介 tdoc.description  | `./<tid>/file/`             | handler/training.ts:163 |
 *
 * 三、缺的是哪些（本插件补）
 *   1. **训练每个章节（section）的正文** `tdoc.dag[].content`
 *      —— 模板 `partials/training_detail.html:64` 直接 `{{ node['content']|markdown|safe }}`，
 *      服务端没有这一步，于是从「训练 → 文件」列表复制出来的 `file://x.mp4` 粘进章节说明后是死地址。
 *   2. **同一页里内联渲染的讨论/评论正文**（`ddocs` 等）
 *      —— 它们显示在容器页上，用同一个容器前缀就是对的。
 *   3. 上面 Hydro 已覆盖的「训练简介 / 作业正文 / 比赛正文」也顺手兜一遍：已换过就不会再命中，纯属防御。
 *      **题目题面不做**（核心会先按 additional_file 校验，插件无条件替换反而会把写错的引用硬变成链接）。
 *
 * 四、边界
 *   - 只改「本次响应里的那份数据」，**不动数据库** —— 编辑器里仍是 `file://` 原文，可反复编辑。
 *   - 只重写 `content` / `description` 这些 Markdown 字段，并且只在**该容器自己的**子树里走
 *     （`tdoc.dag` / `tdoc` / `pdoc` / `ddocs`），不会误伤 `pdict` 里题目自己的题面（前缀不一样）。
 *   - 前缀与 Hydro 自己用的**完全一致**（含比赛/作业的 `file/public/` 那一段），
 *     所以相对地址在 `/d/<domain>/contest/<tid>` 与 `/contest/<tid>` 下都能正确解析。
 */

const FAMILY = 'file-ref';

/** 与 hydrooj/src/handler/{problem,contest,homework,training}.ts 的替换规则保持一致 */
function rewriteRef(text: string, prefix: string) {
    return text
        .replace(/\(file:\/\//g, `(${prefix}`)
        .replace(/="file:\/\//g, `="${prefix}`);
}

const KEYS = new Set(['content', 'description']);

/** 把对象上某个字符串字段里的 file:// 换掉；返回改写条数 */
function rewriteProp(obj: any, key: string, prefix: string) {
    if (!obj || typeof obj[key] !== 'string' || !obj[key].includes('file://')) return 0;
    obj[key] = rewriteRef(obj[key], prefix);
    return 1;
}

/** 在数组/对象子树里递归找 content/description 字符串改写；返回改写条数 */
function rewriteDeep(value: any, prefix: string, depth = 0): number {
    if (depth > 8 || !value || typeof value !== 'object') return 0;
    if (Array.isArray(value)) {
        let n = 0;
        for (const item of value) n += rewriteDeep(item, prefix, depth + 1);
        return n;
    }
    let n = 0;
    for (const key of Object.keys(value)) {
        const v = value[key];
        if (typeof v === 'string') {
            if (KEYS.has(key)) n += rewriteProp(value, key, prefix);
        } else if (v && typeof v === 'object') {
            n += rewriteDeep(v, prefix, depth + 1);
        }
    }
    return n;
}

/** 每个容器页：从响应里取容器 id、算出与 Hydro 一致的前缀、指出要改哪些地方 */
const TARGETS: Array<{
    handler: string;
    idOf: (body: any) => string;
    prefixOf: (id: string) => string;
    apply: (body: any, prefix: string) => number;
}> = [
    {
        handler: 'TrainingDetail',
        idOf: (b) => String(b?.tdoc?.docId ?? b?.tdoc?._id ?? ''),
        prefixOf: (id) => `./${id}/file/`,
        // 章节正文是核心没做的；简介是核心做了的，这里兜底
        apply: (b, p) => rewriteProp(b?.tdoc, 'description', p) + rewriteDeep(b?.tdoc?.dag, p),
    },
    {
        handler: 'HomeworkDetail',
        idOf: (b) => String(b?.tdoc?.docId ?? b?.tdoc?._id ?? ''),
        prefixOf: (id) => `./${id}/file/public/`,
        // 正文核心已做（兜底）；页面上内联渲染的讨论正文是核心没做的
        apply: (b, p) => rewriteProp(b?.tdoc, 'content', p) + rewriteDeep(b?.ddocs, p),
    },
    {
        handler: 'ContestDetail',
        idOf: (b) => String(b?.tdoc?.docId ?? b?.tdoc?._id ?? ''),
        prefixOf: (id) => `./${id}/file/public/`,
        apply: (b, p) => rewriteProp(b?.tdoc, 'content', p) + rewriteDeep(b?.ddocs, p) + rewriteDeep(b?.cdocs, p),
    },
    // 题目题面故意**不做**：核心 problem.ts:386 会先查 additional_file，只有确实挂在那道题上的
    // 附件才替换；插件在这里无条件替换会把「写错的引用」也硬变成链接，语义反而变差。
];

function log(msg: string, ...args: any[]) {
    console.log(`[${FAMILY}] ${msg}`, ...args);
}

export async function apply(ctx: Context) {
    for (const t of TARGETS) {
        // 事件名规则（framework/server.ts:542）：类名去掉结尾 Handler，再拼 #方法
        ctx.on(`handler/after/${t.handler}#get`, (that: any) => {
            const body = that?.response?.body;
            if (!body || typeof body !== 'object') return;
            const id = t.idOf(body);
            if (!id || id === 'undefined') return;
            const prefix = t.prefixOf(id);
            const hit = t.apply(body, prefix);
            if (hit) log('%s %s：把 %d 处 file:// 引用解析成了真实地址（前缀 %s）', t.handler, id, hit, prefix);
        });
    }

    log('已加载：题目/比赛/作业/训练页面上的 file:// 附件引用会被解析成可访问的真实地址');
}
