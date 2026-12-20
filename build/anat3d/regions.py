import re
# 部位（區域）名稱 → 比對 BodyParts3D 部件名稱的規則；順序就是編號（從 1 開始）
VIS = [
 ('delt', r'deltoid'), ('pec', r'pectoralis major'), ('biceps', r'biceps brachii'),
 ('forearm_flex', r'brachioradialis|flexor carpi|flexor digitorum superficialis|flexor digitorum profundus|palmaris|pronator|flexor pollicis longus'),
 ('forearm_ext', r'extensor carpi|extensor digitorum(?! longus| brevis)|extensor digiti minimi|extensor indicis|extensor pollicis|abductor pollicis longus|anconeus|supinator'),
 ('triceps', r'triceps'), ('abs', r'Rectus abdominis \(patch\)|Linea alba'), ('oblique', r'external oblique'),
 ('lat', r'Latissimus dorsi \(patch\)'), ('teres_major', r'teres major'), ('infraspinatus', r'infraspinatus'), ('teres_minor', r'teres minor'),
 ('trap_desc', r'Descending part of .*trapezius'), ('trap_trans', r'Transverse part of .*trapezius'), ('trap_asc', r'Ascending part of .*trapezius'),
 ('erector', r'(iliocostalis|longissimus|spinalis) (lumborum|thoracis)|^spinalis$|Thoracolumbar fascia \(patch\)'),
 ('gmed', r'gluteus medius|gluteus minimus'), ('gmax', r'gluteus maximus'),
 ('ham', r'biceps femoris|semitendinosus|semimembranosus'), ('adductors', r'adductor (longus|brevis|magnus|minimus)|gracilis|pectineus'),
 ('quad', r'rectus femoris|vastus'), ('tib', r'tibialis anterior'), ('gastro', r'gastrocnemius|plantaris'), ('soleus', r'soleus'), ('achilles', r'calcaneal tendon'),
 ('iliopsoas', r'iliacus|psoas'),
]
DEEP = [('rhomboid', r'rhomboid'), ('supraspinatus', r'supraspinatus'), ('iliopsoas_d', r'iliacus|psoas'), ('erector_d', r'(iliocostalis|longissimus|spinalis) (lumborum|thoracis)|^spinalis$')]
def vis_of(name):
    for k, (r, rx) in enumerate(VIS):
        if re.search(rx, name, re.I): return k + 1
    return 0
