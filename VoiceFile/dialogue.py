"""Bounded small talk. Only case rules can change testimony, evidence, or scores."""
import re

# Korean sentence fragments for constrained decoding. No incident facts or confessions.
BANK={
    'hello':(
        ('안녕하세요, 형사님.', '안녕하세요.', '네, 윤슬아 형사님.', '네, 듣고 있어요.'),
        ('어떤 게 궁금하세요?', '뭐부터 말씀드릴까요?', '물어보시면 아는 대로 답할게요.', '편하게 물어보세요.')),
    'thanks':(
        ('아니에요, 형사님.', '네, 형사님.', '저도 고맙습니다.', '별말씀을요.'),
        ('도움이 됐으면 좋겠어요.', '더 생각나는 게 있으면 말씀드릴게요.', '또 궁금하신 게 있으면 물어보세요.')),
    'nervous':(
        ('조금 긴장했어요.', '아무래도 이런 자리는 좀 떨리네요.', '긴장이 좀 되네요.', '괜찮아요.'),
        ('잠깐만 숨 좀 돌릴게요.', '차근차근 물어봐 주세요.', '기억나는 대로 말씀드릴게요.', '천천히 얘기해 볼게요.')),
    'comfort':(
        ('고마워요, 형사님.', '네, 알겠어요.', '그렇게 말씀해 주시니 좀 낫네요.'),
        ('천천히 말씀드릴게요.', '이제 질문해 주세요.', '기억나는 것부터 말씀드릴게요.')),
}

def smalltalk(text):
    q=re.sub(r'[^가-힣]','',text)
    if len(q)>24:
        return None
    if re.fullmatch(r'(안녕(하세요|하십니까)?|반가워요?|여보세요)([가-힣]{0,4}씨)?',q):
        return 'hello'
    if re.fullmatch(r'(네|수고했어요|말씀해주셔서|협조해주셔서)?(고마워요?|감사해요|감사합니다|고맙습니다)',q):
        return 'thanks'
    if re.search('진정하세요|천천히말|긴장하지|안심하세|편하게말|긴장풀|긴장을풀',q):
        return 'comfort'
    if re.search('긴장|떨고|떨려|떨리|불안해|무서워|괜찮으세|괜찮아요',q):
        return 'nervous'

def sentences(kind,previous):
    a,b=BANK[kind]
    options=[x+' '+y for x in a for y in b if not previous.startswith(x)]
    return options or [x+' '+y for x in a for y in b]

def generate(engine,kind,text,previous,actor):
    """Use Qwen token probabilities with a prefix tree of allowed Korean phrases."""
    tk=engine.tokenizer
    system=f"당신은 {actor['name']}입니다. 윤슬아 형사와 대화합니다. {actor['tone']}로 두 문장만 대답하세요."
    clean=lambda x:re.sub(r'[<>\r\n]',' ',x)
    prompt=(f"<|im_start|>system\n{system}<|im_end|>\n<|im_start|>user\n"
            f"직전 답변: {clean(previous)}\n형사: {clean(text)}<|im_end|>\n"
             "<|im_start|>assistant\n<think>\n\n</think>\n\n")
    choices=sentences(kind,previous)
    paths=tk(choices,add_special_tokens=False).input_ids
    root={}
    for path in paths:
        branch=root
        for token in path:
            branch=branch.setdefault(token,{})
        branch[tk.eos_token_id]={}
    with engine.inference('llm'):
        inputs=tk(prompt,return_tensors='pt',add_special_tokens=False).to(engine.device)
        offset=inputs.input_ids.shape[-1]
        def allowed(batch,ids):
            branch=root
            for t in ids[offset:].tolist():
                branch=branch[t]
            return list(branch)
        result=engine.llm.generate(**inputs,do_sample=False,prefix_allowed_tokens_fn=allowed,
                                   pad_token_id=tk.pad_token_id,eos_token_id=tk.eos_token_id,
                                   max_new_tokens=max(map(len,paths))+1)
        reply=tk.decode(result[0,offset:],skip_special_tokens=True).strip()
    if reply not in choices:
        raise ValueError('대화 생성 범위를 확인하세요.')
    return reply
