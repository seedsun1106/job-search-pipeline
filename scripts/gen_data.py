# -*- coding: utf-8 -*-
"""生成原型演示数据 proto_data.js（虚构数据，仅供界面演示）"""
import json, random, hashlib, os

random.seed(20261203)

CITY = ["广州", "广州", "广州", "深圳", "佛山", "东莞"]
BRAND_A = ["云枢", "知微", "数澜", "灵犀", "明澈", "启元", "同衡", "汇智", "深言", "轻舟",
           "格物", "见山", "万向", "清源", "合流", "拓元", "滨江", "南屿", "恒沙", "拾贝",
           "青柠", "白泽", "星垂", "木石", "元知", "砥行", "沐言", "川行", "陆离", "光年"]
BRAND_B = ["科技", "信息技术", "智能科技", "数据科技", "网络科技", "软件", "数字科技", "人工智能"]
SUFFIX = ["有限公司", "股份有限公司", "（广州）有限公司"]

TITLES = [
    ("AI产品经理（实习）", "ai"), ("AI应用产品经理", "ai"), ("产品经理（AI方向）", "ai"),
    ("AI产品助理", "ai"), ("算法产品经理", "ai"), ("AI解决方案顾问", "ai"),
    ("数据产品经理", "data"), ("数据产品经理（实习）", "data"), ("BI产品经理", "data"),
    ("B端产品经理", "b2b"), ("SaaS产品经理", "b2b"), ("企业中台产品经理", "b2b"),
    ("产品运营（实习）", "ops"), ("用户增长产品经理", "ops"), ("内容产品经理", "ops"),
    ("AI训练师", "ai"), ("Prompt工程师", "ai"), ("智能体产品经理", "ai"),
    ("产品经理实习生", "b2b"), ("需求分析师", "b2b"),
]

RESP = {
    "ai": [
        "负责AI应用产品的需求调研与功能设计，输出PRD与原型",
        "跟进大模型能力边界，将业务场景拆解为可落地的模型任务",
        "协同算法与工程团队完成RAG、Agent等能力的接入与调优",
        "搭建产品效果评测集，定义准确率与人工复核口径",
        "梳理行业客户场景，沉淀可复用的行业解决方案模板",
        "负责产品迭代节奏管理，组织需求评审与验收",
    ],
    "data": [
        "负责数据产品的指标体系建设，定义核心指标口径",
        "设计数据看板与分析工具，支撑业务方的日常决策",
        "梳理数据源与加工链路，推动数据质量问题闭环",
        "通过SQL独立完成取数与异动归因分析",
        "沉淀数据分析方法，输出周期性经营分析报告",
    ],
    "b2b": [
        "负责B端产品的需求收集、流程梳理与方案设计",
        "输出业务流程泳道图与状态机，明确各角色权限边界",
        "跟进客户实施与上线，处理配置类与数据类问题",
        "维护产品文档与操作手册，支撑售前与客户成功团队",
        "参与存量客户的需求回访，提炼共性需求进入版本规划",
    ],
    "ops": [
        "负责产品冷启动与用户增长，制定拉新与留存策略",
        "策划并执行线上活动，跟踪转化漏斗并做复盘",
        "维护内容选题与生产流程，把控内容质量",
        "搭建用户分层与触达机制，优化消息触达效率",
        "输出周度运营数据报表，定位关键流失环节",
    ],
}
GATE = [
    "本科及以上学历，2027届毕业生优先",
    "每周到岗不少于4天，可实习6个月以上",
    "熟悉Axure/Figma等原型工具",
    "具备SQL取数能力，能独立完成数据分析",
    "有AI产品或大模型应用相关项目经验",
    "计算机、统计学、信息管理等相关专业",
]
SOFT = [
    "逻辑清晰，具备较强的结构化表达能力",
    "有较强的自驱力与责任心，能承担一定压力",
    "沟通协调能力强，可跨部门推动落地",
    "对AI行业有持续关注与学习热情",
]
TRAPS = [
    ("title", "岗位标题写AI，JD正文无任何技术或产品职责，实为管培生招募"),
    ("salary", "薪资区间上下限相差3倍以上，且未写明实习补贴口径"),
    ("company", "主体为培训/招生机构，JD含「结业」「学员」「能力画像」等表述"),
    ("duty", "职责以「领导交办的其他工作」为主，无明确产品交付物"),
]

# ---------- 「我要什么」：用户自己的要求 ----------
# 与 JD 的要求点方向相反：那组是「岗要什么」，这组是「我要岗给什么」。
# hard=底线（缺了就不该去）；非 hard 只算加分。
WANTS = [
    {"id": "w1", "t": "工作地在广州，或者可以远程", "hard": True,
     "why": "我人在广州，跨城实习不现实"},
    {"id": "w2", "t": "日薪不低于 200 元（月薪按 22 天折算）", "hard": True,
     "why": "低于这个数，不如把时间留给自己做项目"},
    {"id": "w3", "t": "方向是 AI 产品或数据产品", "hard": True,
     "why": "我攒的素材、能讲的项目，都在这两条线上"},
    {"id": "w4", "t": "有转正机会", "hard": False,
     "why": "实习最后要落到一个 offer，不想白做六个月"},
    {"id": "w5", "t": "团队 50 人以上，不是三五人小队", "hard": False,
     "why": "没人带的产品岗，等于自己摸半年"},
    {"id": "w6", "t": "双休，不长期加班", "hard": False,
     "why": "要留时间做自己的项目，也要留时间面试"},
    {"id": "w7", "t": "汇报给产品负责人，不是创始人兼管", "hard": False,
     "why": "要有人能给反馈，不然做完了也不知道对不对"},
]

def h(s, n=8):
    return hashlib.md5(s.encode()).hexdigest()[:n]

def sal_ok(s):
    """日薪/月薪能不能过 200/天 这条线：月薪按 22 个工作日折算；
    -1 = 面议，看不出来。上一版直接拿「月薪>=4K」当过线，
    4-6K 实际只有 ~181/天，会把不达标的岗算成达标。"""
    if "面议" in s:
        return -1
    low = s.split("-")[0]
    if "元/天" in s:
        return 1 if int(low) >= 200 else 0
    return 1 if int(low) * 1000 / 22 >= 200 else 0

def mk_company(i):
    b = BRAND_A[i % len(BRAND_A)]
    suffix = SUFFIX[i % len(SUFFIX)]
    return f"{random.choice(CITY)}{b}{random.choice(BRAND_B)}{suffix}"

def mk_jd(title, kind, resp, gate, soft):
    lines = ["职位描述", "", "职位亮点", "· 团队扁平，直接向产品负责人汇报"]
    lines += ["", "岗位职责"]
    for k, r in enumerate(resp, 1):
        lines.append(f"{k}. {r}")
    lines += ["", "任职要求"]
    for k, g in enumerate(gate, 1):
        lines.append(f"{k}. {g}")
    for k, s in enumerate(soft, 1):
        lines.append(f"{k}. {s}")
    return "\n".join(lines)

jobs = []
# 采集日池：12-02 最新，往前排
DAYS = ["2026-12-02", "2026-12-01", "2026-11-30", "2026-11-28",
        "2026-11-25", "2026-11-23", "2026-11-20", "2026-11-18",
        "2026-11-16", "2026-11-14", "2026-11-12"]

def mk_job(i, ok, verdict, collected, status="pending"):
    title, kind = TITLES[i % len(TITLES)]
    # 判投的岗先过了「方向」这条底线，不会出现「建议投但方向不对」
    if ok and verdict in ("投", "sent") and kind not in ("ai", "data"):
        cand = [t for t in TITLES if t[1] in ("ai", "data")]
        title, kind = cand[i % len(cand)]
    pool = RESP[kind]
    n = min(len(pool), random.choice([4, 5, 6]))
    st = i % len(pool)
    resp = [pool[(st + k) % len(pool)] for k in range(n)]
    gate = random.sample(GATE, 3)
    soft = random.sample(SOFT, 2)
    company = mk_company(i)
    if not ok:
        # 来源不全：公司名空 / 占位 / 岗位名缺
        g = i % 3
        if g == 0:
            company = ""
            gap = ["company_missing"]
        elif g == 1:
            company = "公司名"
            gap = ["company_placeholder"]
        else:
            company = ""
            gap = ["company_missing", "title_missing"]
            title = ""
        jd_text = mk_jd(title or "（岗位名未抓到）", kind, resp, gate, soft)
    else:
        gap = []
        jd_text = mk_jd(title, kind, resp, gate, soft)

    # seg 标这条要求从 JD 哪一段抽出来的：duty=岗位职责（做这些事，不是门槛）
    #                                        must=任职要求（缺一条就是硬伤）
    # hard=是否硬拦截；soft 归 must 但不拦截
    # 准入池是 Agent 先筛过一遍的，门槛满足率本来就高；
    # 投/待定岗的职责覆盖也偏高。不这么给，界面上会出现「缺两条门槛却判投」的硬伤。
    is_pos = ok and verdict in ("投", "sent")
    p_cap = 0.74 if is_pos else 0.54
    reqs = []
    for r in resp:
        reqs.append({"t": r, "k": "cap", "seg": "duty", "hard": False,
                     "hit": random.random() < p_cap,
                     "ev": random.choice(["", "P5 投递助手 · 判定链路", "P1 Agent选型 · 27 条事实", "P3 医疗分类 · 评测集"])})
    for gi, r in enumerate(gate):
        pg = ((0.97, 0.94, 0.82)[gi] if ok else 0.5)
        reqs.append({"t": r, "k": "gate", "seg": "must", "hard": True,
                     "hit": random.random() < pg, "ev": ""})
    for r in soft:
        reqs.append({"t": r, "k": "soft", "seg": "must", "hard": False,
                     "hit": random.random() < (0.9 if is_pos else 0.7), "ev": ""})
    for _i, _r in enumerate(reqs):
        _r["rid"] = "q%02d" % _i

    trap = None
    if random.random() < 0.12:
        trap = random.choice(TRAPS)

    # 「我要什么」要用的岗位客观字段。判投/待定的岗本来就过了一轮意愿筛，
    # 所以广州比例更高；不投的岗里混着跨城、小团队、单休——这才是它们不投的真实原因之一。
    if is_pos:
        salary = random.choices(["200-300元/天", "150-200元/天", "4-6K", "6-8K", "面议"],
                                [.60, .05, .08, .18, .09])[0]
        pw = 0.92
    elif verdict == "待定":
        salary = random.choices(["200-300元/天", "150-200元/天", "4-6K", "6-8K", "面议"],
                                [.40, .12, .20, .10, .18])[0]
        pw = 0.82
    else:
        salary = random.choice(["200-300元/天", "150-200元/天", "3-5K", "4-6K", "6-8K", "面议"])
        pw = 0.52
    cw = random.choices(["gz", "remote", "near"], [pw, 0.05, 1 - pw - 0.05])[0]
    if cw == "gz":
        city, remote = "广州", False
    elif cw == "remote":
        city, remote = random.choice(["深圳", "佛山", "东莞"]), True
    else:
        city, remote = random.choice(["深圳", "佛山", "东莞"]), False
    size = random.choices([8, 15, 30, 60, 120, 300, 800], [.10, .12, .18, .25, .20, .10, .05])[0]
    ot = random.choices(["双休", "大小周", "单休"], [.58, .29, .13])[0]
    ft = random.random() < (0.74 if is_pos else 0.52)
    report = random.choices(["产品负责人", "创始人", ""], [.55, .25, .20])[0]
    wants = [
        {"id": "w1", "hit": 1 if (city == "广州" or remote) else 0},
        {"id": "w2", "hit": sal_ok(salary)},
        {"id": "w3", "hit": 1 if kind in ("ai", "data") else 0},
        {"id": "w4", "hit": 1 if ft else 0},
        {"id": "w5", "hit": 1 if size >= 50 else 0},
        {"id": "w6", "hit": 1 if ot == "双休" else 0},
        {"id": "w7", "hit": {"产品负责人": 1, "创始人": 0, "": -1}[report]},
    ]

    j = {
        "id": f"p{i:04d}",
        "bid": str(100000000 + int(h(f"b{i}", 7), 16) % 899999999),
        "co": company,
        "title": title,
        "salary": salary,
        "city": city,
        "remote": remote,
        "size": size,
        "ot": ot,
        "ft": ft,
        "report": report,
        "wants": wants,
        "collected": collected,
        "ok": ok,
        "gap": gap,
        "verdict": verdict,
        "score": round(random.uniform(0.42, 0.88), 2),
        "reqs": reqs,
        "jd": jd_text,
        "trap": trap,
        "status": status,
        "confirmed": False,
        "domain": kind,
    }
    return j

i = 0
# 250 来源不全：公司名问题 249（空 175 / 占位 74），岗位名缺 198，交集 197
# 只公司名问题 52 + 只岗位名缺 1 + 两者都缺 197 = 250
BUCKETS = [("co", 52), ("title", 1), ("both", 197)]
CO_KIND = ["empty"] * 175 + ["ph"] * 74  # 249 条公司名问题，按序分配
co_k = 0
for tag, n in BUCKETS:
    for _ in range(n):
        j = mk_job(i, True, "不投", random.choice(DAYS[:8]), "gap")
        j["ok"] = False
        j["verdict"] = "不投"
        gaps = []
        if tag in ("co", "both"):
            kind = CO_KIND[co_k % len(CO_KIND)]
            co_k += 1
            if kind == "empty":
                j["co"] = ""
                gaps.append("company_missing")
            else:
                j["co"] = "公司名"
                gaps.append("company_placeholder")
        if tag in ("title", "both"):
            j["title"] = ""
            gaps.append("title_missing")
        j["gap"] = gaps
        j["jd"] = mk_jd(j["title"] or "（岗位名未抓到）", j["domain"],
                        [r["t"] for r in j["reqs"] if r["k"] == "cap"],
                        [r["t"] for r in j["reqs"] if r["k"] == "gate"],
                        [r["t"] for r in j["reqs"] if r["k"] == "soft"])
        jobs.append(j)
        i += 1
# 178 准入：14 已投 + 93 投 + 29 待定 + 42 不投
plan = [("sent", 14)] + [("投", 93)] + [("待定", 29)] + [("不投", 42)]
for verdict, n in plan:
    for _ in range(n):
        st = "sent" if verdict == "sent" else "pending"
        v = "投" if verdict == "sent" else verdict
        jobs.append(mk_job(i, True, v, random.choice(DAYS), st)); i += 1

assert len(jobs) == 428, len(jobs)

# 已投 14 条：状态分布
sent_jobs = [j for j in jobs if j["status"] == "sent"]
for k, j in enumerate(sent_jobs):
    j["sent_at"] = f"2026-11-{20 + k % 10:02d}"
    j["state"] = ["sent", "read", "replied", "replied", "interview", "sent", "read",
                  "replied", "sent", "dead", "read", "replied", "sent", "dead"][k]

# 93 投里，前 30 条为「人已确认」
cand = [j for j in jobs if j["ok"] and j["verdict"] == "投" and j["status"] != "sent"]
confirmed = cand[:30]
for j in confirmed:
    j["confirmed"] = True

# 待定池：29 条，9 条无判定（verdict 空）
hold = [j for j in jobs if j["ok"] and j["verdict"] == "待定"]
HOLD_DAYS = ["2026-12-02", "2026-11-30", "2026-11-28", "2026-11-25",
             "2026-11-23", "2026-11-18", "2026-11-12"]
for k, j in enumerate(hold):
    j["collected"] = HOLD_DAYS[k % len(HOLD_DAYS)]
for j in hold[:9]:
    j["verdict"] = ""
    j["nojudge"] = True

# ---------- 话术 30 条 ----------
OPEN_V = [
    "您好，人在广州，可实习 6 个月以上、每周 5 天。",
    "您好，广州在读，能保证每周 5 天、连续 6 个月。",
    "您好，可实习 6 个月、每周 5 天，随时到岗。",
]
PROJ = {
    "p5": "在 P5 投递助手里把 428 个岗位的 JD 拆成要求点，逐条对上我自己的项目事实，"
          "做了张「这个岗要什么、我能不能接」的对照表，27 条事实、15 个能力维度",
    "p1": "给 3 个 Agent 方案做过横向对比，定了 6 个评估维度（召回、可解释、接入成本、"
          "错误恢复、权限、维护量），最后选了 RAG 那条路，把选型理由写成了一页纸",
    "p3": "给 P3 医疗分类做评测集，标了 800 条样本，定义了准确率口径和人工复核流程，"
          "F1 从 0.61 提到 0.79",
    "p2": "从 0 做了个灵感工具，拉了 120 个种子用户跑了两周，按留存分层改了三版，7 日留存从 8% 到 23%",
}
TAIL = [
    "如果方向匹配，我把整理过的材料发您看看。",
    "方便的话我发一份项目复盘给您，您看有没有参考价值。",
    "需要的话我把那次的记录整理一份发您。",
]
def mk_script_text(j, k):
    """JD 原句 → 我的项目 → 用 JD 原词重述（演示文本，按域轮换项目与句式）"""
    resp = [r["t"] for r in j["reqs"] if r["k"] == "cap"][:1]
    a = resp[0] if resp else "产品需求梳理"
    pick = {"ai": ["p5", "p1"], "data": ["p3", "p5"], "b2b": ["p1", "p5"], "ops": ["p2", "p5"]}.get(j["domain"], ["p5"])
    proj = PROJ[pick[k % len(pick)]]
    open_ = OPEN_V[k % len(OPEN_V)]
    tail = TAIL[k % len(TAIL)]
    form = k % 3
    if form == 0:
        body = f"{open_}看到您这边要{a}，我之前做过一件对得上的事：{proj}。"
    elif form == 1:
        body = f"{open_}您这边写的是{a}，我正好做过：{proj}。"
    else:
        body = f"{open_}{a}这块我上手过——{proj}。"
    return body + tail

scripts = []
FAIL_REASON = ["无可用事实支撑，需人工写", "引句对不上 JD 原文", "出现事实库以外的数字", "套话占比过高", "与同批话术雷同", "超出字数上限"]
for k, j in enumerate(confirmed):
    sid = f"s{k:02d}"
    txt = mk_script_text(j, k)
    fail = k in (3, 7, 11, 16, 19, 23, 26, 28)
    reasons = [FAIL_REASON[k % len(FAIL_REASON)]] if fail else []
    scripts.append({
        "id": sid, "job": j["id"], "text": txt,
        "pass": not fail, "why": reasons,
        "batch": k // 6,
        "sent": False,
        "edit": None,
    })
    j["script"] = sid

# 8 条需改里，给 3 条预置编辑演示（diff）
def drop_first(s):
    parts = s.split("。", 1)
    return parts[1].lstrip("，。") if len(parts) > 1 else s
def add_num(s):
    return s.rstrip("。") + "。那次评测集是 800 条样本、两轮人工复核，口径写在文档里。"

scripts[3]["edit"] = drop_first(scripts[3]["text"])
scripts[7]["edit"] = add_num(scripts[7]["text"])

# ---------- 消息 ----------
pg = [j for j in sent_jobs if j["state"] in ("read", "replied", "interview")]
MSGS = [
    (0, "对方", "你好，方便发一份简历吗？我们这边在找一个能跟算法对接的产品。", "2026-11-28 10:12"),
    (0, "我", "好的，简历已发您邮箱，另外附了一份我做过的 AI 产品需求清单。", "2026-11-28 10:40"),
    (1, "对方", "你之前做的那个评测集，样本是怎么标的？", "2026-11-27 15:02"),
    (1, "我", "800 条，两类标注，一类是意图、一类是槽位，冲突部分由第二人复核。", "2026-11-27 15:20"),
    (2, "对方", "我们这边实习是 200 一天，你能保证每周几天？", "2026-11-26 09:30"),
    (2, "我", "每周 5 天，可以做到 6 个月以上。", "2026-11-26 09:41"),
    (3, "对方", "下周方便来面试吗？", "2026-11-25 18:20"),
    (4, "对方", "岗位已经招到人了，抱歉。", "2026-11-24 11:05"),
]
msgs = []
for idx, who, text, at in MSGS:
    if idx < len(pg):
        msgs.append({"job": pg[idx]["id"], "who": who, "text": text, "at": at})

# ---------- 复盘 ----------
reviews = [
    {"id": "r01", "batch": "B-20261120", "job": sent_jobs[9]["id"], "stage": "已投未回",
     "why": "公司规模偏小，JD 写的产品职责其实由创始人兼着，岗位可能并不真实", "cat": "岗位真实性"},
    {"id": "r02", "batch": "B-20261120", "job": (pg[3]["id"] if len(pg) > 3 else sent_jobs[0]["id"]), "stage": "进面",
     "why": "面试问的全是行业理解，我准备的偏执行细节", "cat": "面试准备"},
    {"id": "r03", "batch": "B-20261115", "job": (pg[0]["id"] if pg else sent_jobs[0]["id"]), "stage": "已回未进面",
     "why": "对方要的是能直接对接算法的，我讲项目讲得太偏产品流程", "cat": "话术方向"},
]

# ---------- 规则/偏好 ----------
styles = [
    {"id": "st1", "name": "开头不重复同一句", "type": "通用", "src": "编辑 diff × 7", "conf": "高",
     "desc": "30 条话术里 7 条被删掉了「您好，可以实习6个月以上每周5天」这句开场，判定为通用缺陷"},
    {"id": "st2", "name": "AI 岗必须提模型能力边界", "type": "域偏好", "src": "编辑 diff × 4", "conf": "中",
     "desc": "集中在 AI 产品域，4 条都被补上了对模型能力边界的描述，倾向域偏好"},
    {"id": "st3", "name": "不写「确保/提升/优化」类效果句", "type": "通用", "src": "闸门拦截 × 12", "conf": "高",
     "desc": "生成侧反复出现无数字支撑的效果句，已进 prompt 约束"},
    {"id": "st4", "name": "B 端岗要提权限或流程", "type": "域偏好", "src": "编辑 diff × 3", "conf": "低",
     "desc": "样本仅 3 条且都在 B 端域，暂记偏好不升规则，攒够 5 条再固化"},
]

# ---------- 错误收集 ----------
issues = []
for j in [x for x in jobs if not x["ok"]]:
    gap = j["gap"][0]
    if len(j["gap"]) > 1:
        label = "公司名 + 岗位名缺"
    else:
        label = {"company_missing": "公司名缺失", "company_placeholder": "公司名为占位文本",
                 "title_missing": "岗位名缺失"}.get(gap, "字段缺失")
    issues.append({
        "job": j["id"], "gap": gap, "label": label,
        "attempts": (int(h(j["id"], 2), 16) % 4),
        "url": f"https://www.zhipin.com/job_detail/{j['id']}.html",
        "collected": j["collected"],
        "title": j["title"],
    })

# ---------- 批次 ----------
batches = [
    {"id": "B-20261202", "name": "本次", "from": "2026-11-12", "to": "2026-12-02",
     "total": 428, "ok": 178, "sent": 14, "now": 164, "state": "reviewing", "cur": True},
    {"id": "B-20261120", "name": "11-20 批", "from": "2026-11-06", "to": "2026-11-20",
     "total": 312, "ok": 141, "sent": 96, "now": 45, "state": "reviewed", "cur": False},
    {"id": "B-20261115", "name": "11-15 批", "from": "2026-11-01", "to": "2026-11-15",
     "total": 260, "ok": 118, "sent": 84, "now": 34, "state": "reviewed", "cur": False},
    {"id": "B-20261108", "name": "11-08 批", "from": "2026-10-25", "to": "2026-11-08",
     "total": 205, "ok": 92, "sent": 71, "now": 21, "state": "reviewed", "cur": False},
]

# 待定分组统计
from collections import Counter
hold_days = Counter(j["collected"] for j in hold)

out = {
    "jobs": jobs,
    "wants": WANTS,
    "scripts": scripts,
    "msgs": msgs,
    "reviews": reviews,
    "styles": styles,
    "issues": issues,
    "batches": batches,
    "meta": {
        "total": 428, "src_bad": 250, "src_ok": 178, "sent": 14, "now": 164,
        "v_tou": sum(1 for j in jobs if j["ok"] and j["verdict"] == "投" and j["status"] != "sent"),
        "v_hold": sum(1 for j in jobs if j["ok"] and (j["verdict"] == "待定" or j.get("nojudge"))),
        "v_no": sum(1 for j in jobs if j["ok"] and j["verdict"] == "不投"),
        "nojudge": 9,
        "confirmed": 30, "to_confirm": 63,
        "scripts": len(scripts),
        "pass": sum(1 for s in scripts if s["pass"]),
        "needfix": sum(1 for s in scripts if not s["pass"]),
        "issues": len(issues),
        "hold_days": dict(hold_days),
    }
}

dst = os.path.join(os.path.dirname(__file__), "..", "prototype", "proto_data.js")
with open(dst, "w", encoding="utf-8") as f:
    f.write("window.PROTO=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";")
print("jobs", len(jobs), "scripts", len(scripts), "issues", len(issues))
print(json.dumps(out["meta"], ensure_ascii=False, indent=1))
print("size KB", round(os.path.getsize(dst) / 1024))
