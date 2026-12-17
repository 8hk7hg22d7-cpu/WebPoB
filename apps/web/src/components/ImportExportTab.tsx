import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  Globe,
  LibraryBig,
  Link2,
  LoaderCircle,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  buildCharacterWindowUrls,
  buildToPobXml,
  CharacterImportError,
  encodeBuildToPobCode,
  fetchCharacterProfileBuild,
  fetchRemoteBuildCode,
  fetchWeGamePoe2Build,
  importBuildFromCode,
  isWeGamePoe2ShareUrl,
  parseCharacterJsonToBuild,
  parsePoeNinjaCharacterUrl,
  type PoeRealm,
} from '@webpob/codec';
import { t, uiText } from '@webpob/i18n';
import { useWebPobStore } from '../store/useWebPobStore';
import { importBuildInWorker } from '../workers/importPobWorkerClient';
import { formatRemoteImportError } from '../utils/importErrors';
import { assertSupportedBuildTreeVersion } from '../utils/legacyTreeGuard';

// ---------------------------------------------------------------------------
// Curated Build Presets (validated against official PoE 1 3.30 / PoE 2 0.5 data)
// ---------------------------------------------------------------------------
const PRESET_XML: Record<string, string> = {
  'poe2-stormweaver-spark': `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="90" targetVersion="3_0" className="Sorceress" ascendClassName="Stormweaver" ascendancyName="Stormweaver" mainSocketGroup="1" activeWeaponSet="1" bandit="None" buildName="Stormweaver Archmage Spark" />
  <Tree activeSpec="1">
    <Spec title="Default" treeVersion="0_5" classId="7" ascendClassId="0" nodes="54447,44871,56216,9485,60685,1826,39037,57710,8616,46819,21560,44405,60878,17044,42736,4203,30555,53960,8975,61196,56045,24647,43691,21746,32701,29517,65009,60505,28050,21280,30047,18882,26786,64352,4739,18845,1755,41965,30346,34006,15408,29695,43736,2254,22419,18407,47555,53697,3041,59795,10156,28950,12777,32597,49046,8569,46034,41029,25557,55668,29240,31977,10159,3567,19240,46358,30979,44733,1433,15782,53675,59498,54814,6744,49357,32194,28002,49938,26196,39710,51821,20115,63243,48160,37778,11741,39131,47931,32474,61942,51184,29502,47307" weaponSet1Nodes="" weaponSet2Nodes="" />
  </Tree>
  <Skills activeSkillSet="1" defaultGemQuality="0">
    <SkillSet id="1" title="Default">
      <Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label="Main Spark" slot="Weapon 1" weaponSets="1,2">
        <Gem gemId="poe2_spark" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_sup_considered_casting" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_arcanesurgesupport" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_sup_supercritical" level="20" quality="20" enabled="true" />
      </Skill>
      <Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label="Spirit Buffs" weaponSets="1,2">
        <Gem gemId="poe2_archmage" level="20" quality="0" enabled="true" />
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: RARE
Voltaic Focus
Attuned Wand
Quality: 20
Implicits: 1
Grants Skill: Level 20 Mana Drain
+4 to Level of all Lightning Spell Skills
100% increased Spell Damage
25% increased Cast Speed
+120 to maximum Mana
    </Item>
    <Item id="2">
Rarity: RARE
Storm Crown
Noble Circlet
Quality: 20
Implicits: 0
+120 to maximum Energy Shield
+80 to maximum Life
+40% to Lightning Resistance
    </Item>
    <Item id="3">
Rarity: RARE
Archmage Robe
Feathered Raiment
Quality: 20
Implicits: 0
+220 to maximum Energy Shield
+100 to maximum Life
+45% to Cold Resistance
+40% to Fire Resistance
    </Item>
    <Item id="4">
Rarity: RARE
Spark Gloves
Adorned Gloves
Quality: 20
Implicits: 0
+90 to maximum Energy Shield
+60 to maximum Life
+38% to Lightning Resistance
    </Item>
    <Item id="5">
Rarity: RARE
Spark Shoes
Bladed Shoes
Quality: 20
Implicits: 0
+90 to maximum Energy Shield
+70 to maximum Life
30% increased Movement Speed
    </Item>
    <Item id="6">
Rarity: RARE
Mana Amulet
Amber Amulet
Quality: 20
Implicits: 0
+60 to maximum Mana
+45 to maximum Life
+30% to Lightning Resistance
+20 to Spirit
    </Item>
    <Item id="7">
Rarity: RARE
Spark Ring
Amethyst Ring
Quality: 20
Implicits: 0
+70 to maximum Life
+42% to Lightning Resistance
+40 to maximum Mana
    </Item>
    <Item id="8">
Rarity: RARE
Storm Ring
Emerald Ring
Quality: 20
Implicits: 0
+65 to maximum Life
+45% to Cold Resistance
+35 to maximum Mana
    </Item>
    <Item id="9">
Rarity: RARE
Mana Belt
Fine Belt
Quality: 20
Implicits: 0
+100 to maximum Life
+45% to Fire Resistance
+50 to maximum Mana
    </Item>
    <ItemSet id="1" title="Default">
      <Slot name="Weapon 1" itemId="1" />
      <Slot name="Helmet" itemId="2" />
      <Slot name="Body Armour" itemId="3" />
      <Slot name="Gloves" itemId="4" />
      <Slot name="Boots" itemId="5" />
      <Slot name="Amulet" itemId="6" />
      <Slot name="Ring 1" itemId="7" />
      <Slot name="Ring 2" itemId="8" />
      <Slot name="Belt" itemId="9" />
    </ItemSet>
  </Items>
  <Config activeConfigSet="1">
    <ConfigSet id="1">
      <Input name="enemyLevel" number="84" />
      <Input name="enemyIsBoss" string="Guardian" />
      <Input name="enemyShocked" boolean="true" />
      <Input name="shockValue" number="30" />
    </ConfigSet>
  </Config>
  <Notes>Stormweaver Archmage Spark preset — +4 Lightning Wand, Spark + Archmage spirit buff.</Notes>
</PathOfBuilding2>`,
  'poe2-ranger-lightning-arrow': `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="90" targetVersion="3_0" className="Ranger" ascendClassName="Deadeye" ascendancyName="Deadeye" mainSocketGroup="1" activeWeaponSet="1" bandit="None" buildName="Ranger Lightning Arrow" />
  <Tree activeSpec="1">
    <Spec title="Default" treeVersion="0_5" classId="2" ascendClassId="0" nodes="50459,56651,35234,6789,4313,35660,18548,28992,13828,49691,31409,50437,1140,15507,48401,35987,38143,43746,16460,24825,29479,34136,13411,48198,29361,17366,10909,16489,48568,26786,42250,16484,22368,29930,37266,63182,5702,24647,56045,61196,12925,36479,64352,44345,48833,15975,62984,21336,49220,33866,7576,13783,22795,43923,50328,61106,61312,29582,29843,19470,55397,59653,6772,60738,50469,44239,55227,24239,55276,26931,39964,65437,40068,18970" weaponSet1Nodes="" weaponSet2Nodes="" />
  </Tree>
  <Skills activeSkillSet="1" defaultGemQuality="0">
    <SkillSet id="1" title="Default">
      <Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label="Main Lightning Arrow" slot="Weapon 1" weaponSets="1,2">
        <Gem gemId="poe2_lightning_arrow" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_elementalfocussupport" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_rapidattackssupport" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_starbornonslaught" level="20" quality="20" enabled="true" />
      </Skill>
      <Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label="Herald" weaponSets="1,2">
        <Gem gemId="poe2_herald_of_thunder" level="20" quality="0" enabled="true" />
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: RARE
Stormstring
Dualstring Bow
Quality: 20
Implicits: 1
+50% Surpassing chance to fire an additional Arrow
+3 to Level of all Lightning Skills
150% increased Physical Damage
Adds 45 to 90 Lightning Damage
20% increased Attack Speed
    </Item>
    <Item id="2">
Rarity: RARE
Ranger Hood
Desert Circlet
Quality: 20
Implicits: 0
+100 to maximum Life
+45% to Lightning Resistance
40% increased Evasion Rating
    </Item>
    <Item id="3">
Rarity: RARE
Ranger Coat
Vile Robe
Quality: 20
Implicits: 0
+180 to maximum Energy Shield
+110 to maximum Life
+45% to Cold Resistance
+40% to Fire Resistance
    </Item>
    <Item id="4">
Rarity: RARE
Swift Gloves
Baroque Gloves
Quality: 20
Implicits: 0
+80 to maximum Life
+40% to Lightning Resistance
16% increased Attack Speed
    </Item>
    <Item id="5">
Rarity: RARE
Swift Boots
Charmed Shoes
Quality: 20
Implicits: 0
+85 to maximum Life
+38% to Cold Resistance
30% increased Movement Speed
    </Item>
    <Item id="6">
Rarity: RARE
Arrow Amulet
Amber Amulet
Quality: 20
Implicits: 0
+50 to maximum Life
+35% to Global Critical Strike Multiplier
+30 to Dexterity
    </Item>
    <Item id="7">
Rarity: RARE
Arrow Ring
Emerald Ring
Quality: 20
Implicits: 0
+70 to maximum Life
+42% to Lightning Resistance
+30 to Dexterity
    </Item>
    <Item id="8">
Rarity: RARE
Gale Ring
Amethyst Ring
Quality: 20
Implicits: 0
+65 to maximum Life
+45% to Cold Resistance
+25% to Chaos Resistance
    </Item>
    <Item id="9">
Rarity: RARE
Fletch Belt
Heavy Belt
Quality: 20
Implicits: 0
+100 to maximum Life
+45% to Fire Resistance
+30 to Strength
    </Item>
    <ItemSet id="1" title="Default">
      <Slot name="Weapon 1" itemId="1" />
      <Slot name="Helmet" itemId="2" />
      <Slot name="Body Armour" itemId="3" />
      <Slot name="Gloves" itemId="4" />
      <Slot name="Boots" itemId="5" />
      <Slot name="Amulet" itemId="6" />
      <Slot name="Ring 1" itemId="7" />
      <Slot name="Ring 2" itemId="8" />
      <Slot name="Belt" itemId="9" />
    </ItemSet>
  </Items>
  <Config activeConfigSet="1">
    <ConfigSet id="1">
      <Input name="enemyLevel" number="84" />
      <Input name="enemyIsBoss" string="Guardian" />
      <Input name="buffOnslaught" boolean="true" />
    </ConfigSet>
  </Config>
  <Notes>Ranger Lightning Arrow preset — +3 Lightning Bow, Elemental Focus + Rapid Attacks I + Onslaught.</Notes>
</PathOfBuilding2>`,
  'poe2-monk-tempest-flurry': `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="90" targetVersion="3_0" className="Monk" ascendClassName="Invoker" ascendancyName="Invoker" mainSocketGroup="1" activeWeaponSet="1" bandit="None" buildName="Monk Tempest Flurry" />
  <Tree activeSpec="1">
    <Spec title="Default" treeVersion="0_5" classId="10" ascendClassId="0" nodes="44683,10364,55342,17248,53960,49220,52980,44343,55276,13411,34136,29479,50469,32701,26598,54176,55463,27875,30555,4203,49046,8569,47177,11672,40783,15358,10320,14548,3443,55180,42736,60685,1826,39037,57710,4456,34058,59376,46358,30979,44733,10742,8357,18970,17366,29361,48198,15975,59541,2254,13769,59636,3242,51184,22314,22821,56935,60230,10192,3823,42857,7576,33866,8975,4157,14725,44223,21336,36778,58182,5702,24239,24825,44239" weaponSet1Nodes="" weaponSet2Nodes="" />
  </Tree>
  <Skills activeSkillSet="1" defaultGemQuality="0">
    <SkillSet id="1" title="Default">
      <Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label="Main Tempest Flurry" slot="Weapon 1" weaponSets="1,2">
        <Gem gemId="poe2_tempestflurry" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_rapidattackssupport" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_sup_supercritical" level="20" quality="20" enabled="true" />
        <Gem gemId="poe2_starbornonslaught" level="20" quality="20" enabled="true" />
      </Skill>
      <Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label="Spirit Buffs" weaponSets="1,2">
        <Gem gemId="poe2_grim_feast" level="20" quality="0" enabled="true" />
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: RARE
Stormstaff
Crackling Quarterstaff
Quality: 20
Implicits: 0
Adds 60 to 120 Lightning Damage
180% increased Physical Damage
25% increased Attack Speed
+35% to Global Critical Strike Multiplier
    </Item>
    <Item id="2">
Rarity: RARE
Monk Hood
Druidic Circlet
Quality: 20
Implicits: 0
+100 to maximum Energy Shield
+85 to maximum Life
+42% to Lightning Resistance
    </Item>
    <Item id="3">
Rarity: RARE
Monk Robe
Sacramental Robe
Quality: 20
Implicits: 0
+200 to maximum Energy Shield
+110 to maximum Life
+45% to Cold Resistance
+40% to Fire Resistance
    </Item>
    <Item id="4">
Rarity: RARE
Monk Gloves
Grim Gloves
Quality: 20
Implicits: 0
+90 to maximum Energy Shield
+70 to maximum Life
18% increased Attack Speed
    </Item>
    <Item id="5">
Rarity: RARE
Monk Boots
Quickslip Shoes
Quality: 20
Implicits: 0
+90 to maximum Energy Shield
+80 to maximum Life
30% increased Movement Speed
    </Item>
    <Item id="6">
Rarity: RARE
Monk Amulet
Amber Amulet
Quality: 20
Implicits: 0
+55 to maximum Life
+35% to Global Critical Strike Multiplier
+30 to Dexterity
    </Item>
    <Item id="7">
Rarity: RARE
Monk Ring
Amethyst Ring
Quality: 20
Implicits: 0
+70 to maximum Life
+42% to Lightning Resistance
+30 to maximum Energy Shield
    </Item>
    <Item id="8">
Rarity: RARE
Storm Ring
Emerald Ring
Quality: 20
Implicits: 0
+65 to maximum Life
+45% to Cold Resistance
+30 to maximum Energy Shield
    </Item>
    <Item id="9">
Rarity: RARE
Monk Belt
Fine Belt
Quality: 20
Implicits: 0
+100 to maximum Life
+45% to Fire Resistance
+25% to Chaos Resistance
    </Item>
    <ItemSet id="1" title="Default">
      <Slot name="Weapon 1" itemId="1" />
      <Slot name="Helmet" itemId="2" />
      <Slot name="Body Armour" itemId="3" />
      <Slot name="Gloves" itemId="4" />
      <Slot name="Boots" itemId="5" />
      <Slot name="Amulet" itemId="6" />
      <Slot name="Ring 1" itemId="7" />
      <Slot name="Ring 2" itemId="8" />
      <Slot name="Belt" itemId="9" />
    </ItemSet>
  </Items>
  <Config activeConfigSet="1">
    <ConfigSet id="1">
      <Input name="enemyLevel" number="84" />
      <Input name="enemyIsBoss" string="Guardian" />
      <Input name="buffOnslaught" boolean="true" />
    </ConfigSet>
  </Config>
  <Notes>Monk Tempest Flurry preset — Crackling Quarterstaff + Onslaught spirit buff.</Notes>
</PathOfBuilding2>`,
};

interface CuratedPresetMeta {
  id: string;
  game: 'poe1' | 'poe2';
  titleZh: string;
  titleEn: string;
  roleZh: string;
  roleEn: string;
  tagsZh: string[];
  tagsEn: string[];
}

const CURATED_PRESETS: CuratedPresetMeta[] = [
  {
    id: 'poe2-stormweaver-spark',
    game: 'poe2',
    titleZh: '风暴编织者 · 大法师电球',
    titleEn: 'Stormweaver Archmage Spark',
    roleZh: '魔巫 / 风暴编织者 · Lv.90',
    roleEn: 'Sorceress / Stormweaver · Lv.90',
    tagsZh: ['电球', '大法师', '+4 闪电法杖', '精魂保留'],
    tagsEn: ['Spark', 'Archmage', '+4 Lightning Wand', 'Spirit reserve'],
  },
  {
    id: 'poe2-ranger-lightning-arrow',
    game: 'poe2',
    titleZh: '游侠 · 闪电箭 +3 弓',
    titleEn: 'Ranger Lightning Arrow',
    roleZh: '游侠 / 锐眼 · Lv.90',
    roleEn: 'Ranger / Deadeye · Lv.90',
    tagsZh: ['闪电箭', '+3 弓', '元素集中', '快速攻击 I', '猛攻'],
    tagsEn: ['Lightning Arrow', '+3 Bow', 'Elemental Focus', 'Rapid Attacks I', 'Onslaught'],
  },
  {
    id: 'poe2-monk-tempest-flurry',
    game: 'poe2',
    titleZh: '武僧 · 疾风骤雨长杖',
    titleEn: 'Monk Tempest Flurry',
    roleZh: '武僧 / 祈求者 · Lv.90',
    roleEn: 'Monk / Invoker · Lv.90',
    tagsZh: ['疾风骤雨', '裂电长杖', '猛攻', '精魂保留'],
    tagsEn: ['Tempest Flurry', 'Crackling Quarterstaff', 'Onslaught', 'Spirit reserve'],
  },
];

export function ImportExportTab() {
  const {
    locale,
    build,
    corsProxyUrl,
    setCorsProxyUrl,
    replaceBuild,
    loadSampleBuild,
    ensureOfficialDataLoaded,
    ensureBuildCodecDataLoaded,
    ensureSecondaryDataLoaded,
  } = useWebPobStore();

  const [importInput, setImportInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Curated Build Presets Gallery
  const [presetFilter, setPresetFilter] = useState<'all' | 'poe2'>('all');
  const [presetStatus, setPresetStatus] = useState<{ ok: boolean; presetId: string; text: string } | null>(null);
  const [loadingPresetId, setLoadingPresetId] = useState<string | null>(null);

  // Raw PoB XML Inspector
  const [xmlOpen, setXmlOpen] = useState(false);
  const [xmlCopied, setXmlCopied] = useState(false);

  // Character Profile Importer (GGG International / Tencent CN + Zero-Proxy JSON)
  const [realm, setRealm] = useState<PoeRealm>('pc');
  const [accountName, setAccountName] = useState('');
  const [characterName, setCharacterName] = useState('');
  const [passivesJsonInput, setPassivesJsonInput] = useState('');
  const [itemsJsonInput, setItemsJsonInput] = useState('');
  const [jsonImportOpen, setJsonImportOpen] = useState(false);
  const [charMsg, setCharMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [charLoading, setCharLoading] = useState(false);

  const directJsonUrls = useMemo(() => {
    if (!accountName.trim() || !characterName.trim()) return null;
    return buildCharacterWindowUrls({
      realm,
      accountName,
      characterName,
    });
  }, [realm, accountName, characterName]);

  const shareCode = useMemo(() => encodeBuildToPobCode(build), [build]);
  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return `#pob=${shareCode}`;
    return `${window.location.origin}${window.location.pathname}#pob=${shareCode}`;
  }, [shareCode]);
  const xmlPreview = useMemo(() => buildToPobXml(build), [build]);
  const xmlLineCount = useMemo(() => xmlPreview.split('\n').length, [xmlPreview]);
  const xmlByteSize = useMemo(() => new TextEncoder().encode(xmlPreview).length, [xmlPreview]);
  const visiblePresets = useMemo(
    () => (presetFilter === 'all' ? CURATED_PRESETS : CURATED_PRESETS.filter((p) => p.game === presetFilter)),
    [presetFilter],
  );

  const handleLoadPreset = async (preset: CuratedPresetMeta) => {
    const xml = PRESET_XML[preset.id];
    if (!xml) return;
    setLoadingPresetId(preset.id);
    setPresetStatus(null);
    try {
      await Promise.all([
        ensureOfficialDataLoaded(preset.game),
        ensureBuildCodecDataLoaded(preset.game),
        ensureSecondaryDataLoaded(preset.game),
      ]);
      const { build: imported } = importBuildFromCode(xml);
      assertSupportedBuildTreeVersion(imported);
      await replaceBuild(imported);
      setPresetStatus({
        ok: true,
        presetId: preset.id,
        text:
          uiText(locale, `已加载模板「${preset.titleZh}」：${imported.name}（${imported.tree.allocatedNodeIds.length} 天赋点 / ${Object.keys(imported.equipped).length} 件装备）`, `Loaded "${preset.titleEn}": ${imported.name} (${imported.tree.allocatedNodeIds.length} passives, ${Object.keys(imported.equipped).length} items)`),
      });
    } catch (err) {
      setPresetStatus({
        ok: false,
        presetId: preset.id,
        text:
          uiText(locale, `模板加载失败：${formatRemoteImportError(err, locale)}`, `Failed to load preset: ${formatRemoteImportError(err, locale)}`),
      });
    } finally {
      setLoadingPresetId(null);
    }
  };

  const handleCopyXml = async () => {
    try {
      await navigator.clipboard.writeText(xmlPreview);
      setXmlCopied(true);
      setTimeout(() => setXmlCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleImport = async () => {
    const raw = importInput.trim();
    if (!raw) return;
    setLoading(true);
    setMessage(null);
    try {
      const effectiveProxy =
        corsProxyUrl.trim() ||
        (typeof window !== 'undefined' ? `${window.location.origin}/api/proxy` : '');
      if (isWeGamePoe2ShareUrl(raw)) {
        await Promise.all([
          ensureOfficialDataLoaded('poe2'),
          ensureBuildCodecDataLoaded('poe2'),
          ensureSecondaryDataLoaded('poe2'),
        ]);
        const imported = await fetchWeGamePoe2Build(raw, effectiveProxy);
        assertSupportedBuildTreeVersion(imported);
        await replaceBuild(imported, { autoPickBestSkill: true });
        setMessage({
          ok: true,
          text:
            uiText(locale, `已导入 WeGame 国服角色：${imported.name}（${imported.tree.allocatedNodeIds.length} 天赋点 / ${Object.keys(imported.equipped).length} 件装备 / ${imported.skills.length} 组技能）`, `Imported WeGame PoE 2 build: ${imported.name} (${imported.tree.allocatedNodeIds.length} passives / ${Object.keys(imported.equipped).length} items / ${imported.skills.length} skill groups)`),
        });
        setImportInput('');
        return;
      }

      const ninjaChar = parsePoeNinjaCharacterUrl(raw);
      if (ninjaChar) {
        setMessage({
          ok: false,
          text: uiText(
            locale,
            `检测到 poe.ninja 角色详情页链接（${ninjaChar.game.toUpperCase()} · ${ninjaChar.character}）。poe.ninja 受 Cloudflare 人机校验防护，无法直接抓取网页；请在浏览器中打开该页面，点击「Copy PoB code」复制 PoB 分享码后直接粘贴导入。`,
            `Detected a poe.ninja character webpage (${ninjaChar.game.toUpperCase()} · ${ninjaChar.character}). poe.ninja is protected behind Cloudflare verification and cannot be fetched directly; open the page in your browser, click "Copy PoB code", and paste the PoB code directly into WebPoB.`,
            `偵測到 poe.ninja 角色詳情頁連結（${ninjaChar.game.toUpperCase()} · ${ninjaChar.character}）。poe.ninja 受 Cloudflare 人機驗證防護，無法直接擷取網頁；請在瀏覽器中開啟該頁面，點擊「Copy PoB code」複製 PoB 分享碼後直接貼上匯入。`,
          ),
        });
        return;
      }

      let code = raw;
      if (/^https?:\/\//i.test(raw)) {
        code = await fetchRemoteBuildCode(raw, effectiveProxy);
      }
      const { build: imported, game: targetGame } = await importBuildInWorker(code);
      await Promise.all([
        ensureOfficialDataLoaded(targetGame),
        ensureBuildCodecDataLoaded(targetGame),
        ensureSecondaryDataLoaded(targetGame),
      ]);
      await replaceBuild(imported);
      setMessage({ ok: true, text: `${t(locale, 'import.success')} (${imported.name})` });
      setImportInput('');
    } catch (err) {
      setMessage({
        ok: false,
        text: `${t(locale, 'import.error')} ${formatRemoteImportError(err, locale)}`,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5 max-w-5xl">
      <h2 className="text-base font-bold text-amber-200">{t(locale, 'import.title')}</h2>

      {/* Export Share Code */}
      <div className="pob-panel rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Upload className="w-4 h-4" />
            {t(locale, 'import.shareCode')}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-500/40 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedLink
                ? t(locale, 'import.copied')
                : uiText(locale, '复制直达链接', 'Copy Share URL')}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t(locale, 'import.copied') : t(locale, 'import.copy')}
            </button>
          </div>
        </div>
        <textarea
          readOnly
          rows={3}
          value={shareCode}
          className="pob-input w-full rounded p-2.5 text-[11px] font-mono text-zinc-300 break-all"
        />
      </div>

      {/* Import Code / URL */}
      <div className="pob-panel rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Download className="w-4 h-4" />
            {t(locale, 'import.importBtn')}
          </h3>
          <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-200">
            {uiText(locale, '支持 PoB 码 · pobb.in · poe.ninja · maxroll.gg · WeGame 降临助手国服分享链接', 'Supports PoB code · pobb.in · poe.ninja · maxroll.gg · WeGame PoE 2 CN share links')}
          </span>
        </div>
        <textarea
          rows={3}
          value={importInput}
          onChange={(e) => setImportInput(e.target.value)}
          placeholder={t(locale, 'import.pasteCodePlaceholder')}
          className="pob-input w-full rounded p-2.5 text-xs font-mono"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 flex-1 min-w-0 w-full sm:w-auto">
            <label className="text-[11px] text-zinc-400 shrink-0">
              {t(locale, 'import.proxyUrl')}:
            </label>
            <input
              type="text"
              value={corsProxyUrl}
              onChange={(e) => setCorsProxyUrl(e.target.value)}
              placeholder="https://your-worker.workers.dev"
              className="pob-input rounded px-2 py-1 text-xs w-full sm:flex-1 min-w-0"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleImport}
            className="px-4 py-1.5 rounded text-xs font-semibold bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 border border-amber-500/50 cursor-pointer disabled:opacity-50"
          >
            {loading ? '...' : t(locale, 'import.importBtn')}
          </button>
        </div>
        {message && (
          <div className={`text-xs ${message.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
            {message.text}
          </div>
        )}
      </div>

      {/* Character Profile Importer (GGG International & Tencent CN + Zero-Proxy JSON) */}
      <div className="pob-panel rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
            <Globe className="w-4 h-4" />
            {uiText(locale, '官方角色导入 (GGG 国际服 / 腾讯国服 / 免代理 JSON 导入)', 'Import Character Profile (GGG International / Tencent CN / Direct JSON)')}
          </h3>
          <div className="flex items-center gap-1 text-[11px]">
            <button
              type="button"
              onClick={() => setRealm('pc')}
              className={`px-2 py-0.5 rounded border cursor-pointer ${
                realm === 'pc'
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                  : 'bg-[#121623] border-[#252c40] text-zinc-400'
              }`}
            >
              {uiText(locale, '国际服 (pathofexile.com)', 'International (GGG)')}
            </button>
            <button
              type="button"
              onClick={() => setRealm('tencent')}
              className={`px-2 py-0.5 rounded border cursor-pointer ${
                realm === 'tencent'
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-[#121623] border-[#252c40] text-zinc-400'
              }`}
            >
              {uiText(locale, '国服 (poe.game.qq.com)', 'Tencent CN')}
            </button>
          </div>
        </div>

        {realm === 'tencent' && (
          <div className="rounded bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-[11px] text-amber-100/90 leading-relaxed">
            {build.game === 'poe2'
              ? uiText(
                  locale,
                  '提示：PoE 2 国服（《流放之路：降临》）无需填账号名，也无需配置代理——请直接在最上方输入框粘贴 WeGame 降临助手的角色分享链接一键导入。',
                  'Tip: For PoE 2 CN, no account name or proxy setup is needed — paste a WeGame PoE 2 Helper share link directly into the main import box above.',
                )
              : uiText(
                  locale,
                  '提示：腾讯国服官网（poe.game.qq.com）即使角色公开也要求登录 QQ 才能读取数据，网页直接拉取通常会返回 401（无需自己配代理）。建议直接使用下方「免代理直连」：先在浏览器登录国服官网，再点快捷链接复制粘贴两段数据即可导入，或粘贴桌面版 PoB 分享码。',
                  'Tip: Tencent CN (poe.game.qq.com) requires QQ login even for public profiles, so direct online fetch returns HTTP 401 (no proxy setup needed). Log in to poe.game.qq.com in your browser and use Zero-Proxy Mode below, or paste a PoB code above.',
                )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder={uiText(locale, '账号名 (如 Player#1234)', 'Account Name (e.g. Player#1234)')}
            className="pob-input rounded px-2.5 py-1.5 text-xs"
          />
          <input
            type="text"
            value={characterName}
            onChange={(e) => setCharacterName(e.target.value)}
            placeholder={uiText(locale, '角色名 (Character Name)', 'Character Name')}
            className="pob-input rounded px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={charLoading || !accountName.trim() || !characterName.trim()}
            onClick={async () => {
              setCharLoading(true);
              setCharMsg(null);
              try {
                const effectiveProxy =
                  corsProxyUrl.trim() ||
                  (typeof window !== 'undefined' ? `${window.location.origin}/api/proxy` : '');
                await Promise.all([
                  ensureOfficialDataLoaded(build.game),
                  ensureBuildCodecDataLoaded(build.game),
                  ensureSecondaryDataLoaded(build.game),
                ]);
                const imported = await fetchCharacterProfileBuild({
                  realm,
                  accountName,
                  characterName,
                  game: build.game,
                  corsProxyBase: effectiveProxy,
                });
                assertSupportedBuildTreeVersion(imported);
                await replaceBuild(imported, { autoPickBestSkill: true });
                setCharMsg({
                  ok: true,
                  text:
                    uiText(locale, `已导入角色 ${imported.name} (${imported.tree.allocatedNodeIds.length} 天赋点 / ${Object.keys(imported.equipped).length} 件装备)`, `Imported ${imported.name} (${imported.tree.allocatedNodeIds.length} passives, ${Object.keys(imported.equipped).length} items)`),
                });
              } catch (err) {
                let text = formatRemoteImportError(err, locale);
                if (err instanceof CharacterImportError) {
                  if (err.code === 'TENCENT_AUTH_REQUIRED') {
                    setJsonImportOpen(true);
                    text = uiText(
                      locale,
                      `国服官网返回 HTTP ${err.passivesStatus}/${err.itemsStatus}（未登录）：腾讯官网即使角色公开也要求登录 QQ，网页已内置代理、无需手动配置。PoE 2 国服请到最上方粘贴 WeGame 分享链接。`,
                      err.message,
                    );
                  } else if (err.code === 'PROFILE_PRIVATE_OR_AUTH') {
                    setJsonImportOpen(true);
                    text = uiText(
                      locale,
                      `官网返回 HTTP ${err.passivesStatus}/${err.itemsStatus}：角色档案可能未设为公开，或需要登录权限。请确认官网隐私设置已公开角色，或使用下方「免代理直连」复制 JSON 导入。`,
                      err.message,
                    );
                  } else if (err.code === 'CHARACTER_NOT_FOUND') {
                    text = uiText(
                      locale,
                      `官网返回 HTTP ${err.passivesStatus}/${err.itemsStatus}：未找到该账号或角色，请检查账号名（含 #编号）与角色名是否完全一致。`,
                      err.message,
                    );
                  } else {
                    text = uiText(
                      locale,
                      `官网返回 HTTP ${err.passivesStatus}/${err.itemsStatus}：在线拉取失败，请稍后重试或改用下方「免代理直连」导入。`,
                      err.message,
                    );
                  }
                }
                setCharMsg({
                  ok: false,
                  text,
                });
              } finally {
                setCharLoading(false);
              }
            }}
            className="px-3 py-1.5 rounded text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/50 cursor-pointer disabled:opacity-50"
          >
            {charLoading
              ? '...'
              : uiText(locale, '在线拉取角色', 'Fetch Character')}
          </button>
        </div>

        <details
          open={jsonImportOpen}
          onToggle={(e) => setJsonImportOpen(e.currentTarget.open)}
          className="rounded bg-[#0b0e15] border border-[#22283a] p-3 space-y-2"
        >
          <summary className="text-[11px] font-semibold text-zinc-300 cursor-pointer">
            {uiText(locale, '免代理直连：粘贴官网 get-passive-skills / get-items JSON 导入', 'Zero-Proxy Mode: Paste get-passive-skills / get-items JSON directly')}
          </summary>
          {directJsonUrls && (
            <div className="pt-2 space-y-1.5">
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {uiText(
                  locale,
                  '先在浏览器登录官网，点开下面两个链接，把网页里的文字全选复制并分别粘贴到下方两个框即可：',
                  'Log in to the official site in your browser, open both links below, then copy-paste each page JSON into the matching box:',
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={directJsonUrls.passivesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded text-[11px] font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/40"
                >
                  {uiText(locale, '1. 打开天赋数据 (get-passive-skills) ↗', '1. Open Passives JSON ↗')}
                </a>
                <a
                  href={directJsonUrls.itemsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded text-[11px] font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/40"
                >
                  {uiText(locale, '2. 打开装备数据 (get-items) ↗', '2. Open Items JSON ↗')}
                </a>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2">
            <textarea
              rows={3}
              value={passivesJsonInput}
              onChange={(e) => setPassivesJsonInput(e.target.value)}
              placeholder='{"hashes":[54447,57264,...]} (get-passive-skills JSON)'
              className="pob-input rounded p-2 text-[11px] font-mono"
            />
            <textarea
              rows={3}
              value={itemsJsonInput}
              onChange={(e) => setItemsJsonInput(e.target.value)}
              placeholder='{"character":{"name":"...","class":"Elementalist","level":95},"items":[...]} (get-items JSON)'
              className="pob-input rounded p-2 text-[11px] font-mono"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!passivesJsonInput.trim() && !itemsJsonInput.trim()}
              onClick={async () => {
                setCharMsg(null);
                setCharLoading(true);
                try {
                  await Promise.all([
                    ensureOfficialDataLoaded(build.game),
                    ensureBuildCodecDataLoaded(build.game),
                    ensureSecondaryDataLoaded(build.game),
                  ]);
                  const imported = parseCharacterJsonToBuild({
                    game: build.game,
                    characterName: characterName.trim() || undefined,
                    passivesJson: passivesJsonInput.trim() || undefined,
                    itemsJson: itemsJsonInput.trim() || undefined,
                  });
                  assertSupportedBuildTreeVersion(imported);
                  await replaceBuild(imported, { autoPickBestSkill: true });
                  setPassivesJsonInput('');
                  setItemsJsonInput('');
                  setCharMsg({
                    ok: true,
                    text:
                      uiText(locale, `JSON 导入成功：${imported.name} (${imported.tree.allocatedNodeIds.length} 天赋点 / ${Object.keys(imported.equipped).length} 装备)`, `Imported from JSON: ${imported.name} (${imported.tree.allocatedNodeIds.length} passives, ${Object.keys(imported.equipped).length} items)`),
                  });
                } catch (err) {
                  setCharMsg({
                    ok: false,
                    text: `JSON Error: ${formatRemoteImportError(err, locale)}`,
                  });
                } finally {
                  setCharLoading(false);
                }
              }}
              className="px-3 py-1 rounded text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer disabled:opacity-50"
            >
              {uiText(locale, '解析 JSON 并导入角色', 'Parse & Import Character JSON')}
            </button>
          </div>
        </details>

        {charMsg && (
          <div className={`text-xs ${charMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
            {charMsg.text}
          </div>
        )}
      </div>

      {/* Curated Build Presets Gallery */}
      <div className="pob-panel rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <LibraryBig className="w-4 h-4" />
            {uiText(locale, '经典构筑模板库（PoE 2 0.5 旧版）', 'Legacy PoE 2 0.5 Build Presets')}
            <span className="text-[10px] font-mono font-normal text-zinc-500">
              ({visiblePresets.length}/{CURATED_PRESETS.length})
            </span>
          </h3>
          <div className="flex items-center gap-1 text-[11px]">
            {([
              ['all', uiText(locale, '全部', 'All')],
              ['poe2', 'PoE 2'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPresetFilter(key)}
                className={`px-2.5 py-0.5 rounded-full border cursor-pointer transition ${
                  presetFilter === key
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-[#121623] border-[#252c40] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {visiblePresets.map((preset) => {
            const isPoe2 = preset.game === 'poe2';
            const loadingThis = loadingPresetId === preset.id;
            const status = presetStatus?.presetId === preset.id ? presetStatus : null;
            return (
              <div
                key={preset.id}
                className={`rounded-md border bg-[#0f131e] p-3 space-y-2 transition ${
                  status?.ok
                    ? 'border-emerald-500/50'
                    : isPoe2
                      ? 'border-sky-500/30 hover:border-sky-400/60'
                      : 'border-amber-500/30 hover:border-amber-400/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase border ${
                          isPoe2
                            ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {'PoE 2 · 0.5'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-zinc-100 mt-1 truncate">
                      {uiText(locale, preset.titleZh, preset.titleEn)}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {uiText(locale, preset.roleZh, preset.roleEn)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loadingPresetId !== null}
                    onClick={() => void handleLoadPreset(preset)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border shrink-0 cursor-pointer transition disabled:opacity-50 ${
                      isPoe2
                        ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border-sky-500/50'
                        : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-500/50'
                    }`}
                  >
                    {loadingThis ? (
                      <LoaderCircle className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    {loadingThis
                      ? uiText(locale, '加载中', 'Loading')
                      : uiText(locale, '加载模板', 'Load')}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {(locale === 'en'
                    ? preset.tagsEn
                    : preset.tagsZh.map((tag) => uiText(locale, tag, tag))
                  ).map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-[#161c2b] border border-[#2a3147] text-zinc-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {status && (
                  <div
                    className={`flex items-start gap-1 text-[11px] ${
                      status.ok ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {status.ok ? (
                      <BadgeCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    )}
                    <span>{status.text}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-[10px] text-zinc-500">
          {uiText(locale, '这些是 PoE 2 0.5 旧版模板。1.0 天赋树已变，点击加载只会提示需手动迁移，不会按 1.0 树自动换算点位。', 'These presets use the legacy PoE 2 0.5 tree. The 1.0 passive tree changed, so loading them only shows a manual-migration notice and never remaps points onto 1.0.')}
        </div>
      </div>

      {/* Quick Sample Builds */}
      <div className="pob-panel rounded-lg p-4 space-y-2.5">
        <h3 className="text-xs font-bold text-amber-300">{t(locale, 'import.sampleBuilds')}</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadSampleBuild('poe2')}
            className="px-3 py-1.5 rounded text-xs bg-sky-600/20 hover:bg-sky-600/30 text-sky-200 border border-sky-500/40 cursor-pointer"
          >
            PoE 2 — Stormweaver Archmage Spark (魔巫大法师电球)
          </button>
        </div>
      </div>

      {/* Raw PoB XML Inspector */}
      <div className="pob-panel rounded-lg p-4 space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setXmlOpen((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-zinc-200 cursor-pointer"
          >
            {xmlOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            <FileCode2 className="w-4 h-4 text-sky-300" />
            {uiText(locale, '查看 / 复制 PoB XML 源码', 'Inspect Raw PoB XML')}
          </button>
          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
            <span>{uiText(locale, `${xmlLineCount} 行`, `${xmlLineCount} lines`)}</span>
            <span className="text-zinc-600">·</span>
            <span>
              {(xmlByteSize / 1024).toFixed(2)} KB ({xmlByteSize.toLocaleString()} B)
            </span>
            <button
              type="button"
              onClick={() => void handleCopyXml()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-sans font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-500/40 cursor-pointer"
            >
              {xmlCopied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
              {xmlCopied
                ? uiText(locale, '已复制', 'Copied')
                : uiText(locale, '复制 XML', 'Copy XML')}
            </button>
          </div>
        </div>
        {xmlOpen && (
          <pre className="p-3 rounded bg-[#0a0c12] border border-[#222838] text-[11px] font-mono text-zinc-400 overflow-auto max-h-96 leading-relaxed">
            {xmlPreview}
          </pre>
        )}
      </div>
    </div>
  );
}
