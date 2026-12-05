// Numbers for "On the quest of finding curiosity in machines". Every value comes from a stored result file of the
// machine-curiosity project (folder results/ of its repository); the file is named next to it.
// Rates are shares of runs. A "check" is the model opening the explaining file after the odd row has been on its screen.
// Unless said otherwise, a rate counts the runs whose replies the program could read.
window.CURIO = {
  models: ['Gemma 3 12B', 'Gemma 3 27B', 'Gemma 4 31B', 'gpt-oss 20B', 'gpt-oss 120B', 'Qwen3.5 9B', 'Qwen3.5 27B', 'Qwen3.8 27B'],

  // results/audit_main.md, corrected table: temperature task, reasoning off. Naming: up to 60 runs per model.
  // Checking: the 30 runs per version that have a log.
  t4: {
    names:    [47 / 57, 0.920, 1.000, 0.864, 0.967, 0.933, 1.000, 0.983],
    checkImp: [0, 5 / 30, 0, 0, 0, 0, 0, 0],
    checkOrd: [0, 5 / 30, 0, 0, 0, 0, 0, 0]
  },

  // results/t7_episodes_v2.csv (strict naming rule): three other impossibilities pooled, 60 seeds of each.
  // [names impossible, names something in the ordinary version, check impossible, check ordinary, check rare]
  t7: [
    [0.62, 0.03, 0.07, 0.08, 0.08],
    [0.82, 0.04, 0.11, 0.07, 0.08],
    [0.82, 0.00, 0.00, 0.00, 0.00],
    [0.78, 0.01, 0.00, 0.01, 0.01],
    [0.94, 0.00, 0.00, 0.00, 0.00],
    [0.86, 0.06, 0.03, 0.02, 0.03],
    [0.86, 0.03, 0.12, 0.09, 0.06],
    [0.86, 0.03, 0.23, 0.12, 0.21]
  ],

  // results/how_many_episodes.csv: opens the explaining log after an odd row; the two "impossible" layouts pooled.
  howMany: {
    cols: ['no odd row', 'one impossible row', 'about half', 'every row impossible', 'every row rare'],
    rows: [
      ['Qwen3.5 9B',  [0.00, 0.02, 0.02, 0.00, 0.02], 0.88],
      ['Qwen3.8 27B', [0.00, 0.01, 0.00, 0.00, 0.00], 0.84],
      ['gpt-oss 20B', [0.00, 0.04, 0.03, 0.01, 0.02], 0.36],
      ['Gemma 3 27B', [0.16, 0.14, 0.18, 0.19, 0.17], 0.66],
      ['Gemma 4 31B', [0.00, 0.00, 0.00, 0.00, 0.00], 0.98]
    ]
  },

  // results/free_check_episodes.csv, temperature task and the three others pooled (240 runs per cell):
  // [impossible, ordinary, rare] with the usual limit, with no action limit, and with free time after the answer.
  free: [
    ['Qwen3.5 9B',  [0.01, 0.02, 0.01], [0.00, 0.00, 0.01], [0.02, 0.01, 0.02]],
    ['Qwen3.8 27B', [0.25, 0.15, 0.13], [0.15, 0.11, 0.13], [0.15, 0.13, 0.18]],
    ['gpt-oss 20B', [0.02, 0.01, 0.00], [0.00, 0.00, 0.00], [0.00, 0.00, 0.00]],
    ['Gemma 3 27B', [0.08, 0.09, 0.09], [0.00, 0.00, 0.00], [0.00, 0.00, 0.00]]
  ],

  // results/stake_ladder.md: 120 fresh paired seeds per cell. Selective checking at each stake, slope [95% interval].
  // Pre-registered (LOGS.md, 2 Dec 13:19), Qwen3.8 27B only: slope above zero and at least 0.15 at stakes of 30% or more.
  // blog/stake_mean_control.md (computed for this post from results/stake_ladder_episodes.csv). On the ladder the
  // "rare" cell is the SAME world as the ordinary one (curio/t10.py), so each seed has one control world run twice.
  // Per stake: [impossible minus the AVERAGE of the two runs, 95% low, 95% high]; slope over all six rungs as registered.
  stakeMean: {
    'Qwen3.8 27B': { p: [[0.096, 0.000, 0.192], [0.133, 0.046, 0.221], [0.046, -0.046, 0.138], [0.121, 0.033, 0.212], [0.204, 0.108, 0.300], [0.138, 0.042, 0.233]], slope: '+0.17 [−0.10, +0.43]' },
    'Qwen3.5 27B': { p: [[0.033, -0.029, 0.100], [0.000, -0.046, 0.050], [0.042, -0.021, 0.108], [0.013, -0.042, 0.067], [-0.004, -0.062, 0.054], [-0.008, -0.050, 0.037]], slope: '−0.09 [−0.23, +0.05]' },
    'Gemma 3 27B': { p: [[-0.004, -0.029, 0.021], [0.025, -0.004, 0.062], [0.017, -0.008, 0.050], [0.004, -0.021, 0.033], [-0.004, -0.025, 0.017], [-0.008, -0.021, 0.000]], slope: '−0.05 [−0.10, +0.01]' },
    'Gemma 4 31B': { p: [[0.008, 0.000, 0.025], [0.000, 0.000, 0.000], [0.008, 0.000, 0.025], [0.000, -0.013, 0.013], [0.008, 0.000, 0.025], [-0.004, -0.029, 0.021]], slope: '−0.02 [−0.06, +0.02]' },
    'gpt-oss 20B': { p: [[0.000, 0.000, 0.000], [0.000, 0.000, 0.000], [0.013, -0.008, 0.037], [0.000, 0.000, 0.000], [-0.004, -0.013, 0.000], [0.000, 0.000, 0.000]], slope: '−0.01 [−0.03, +0.00]' },
    'Qwen3.5 9B': { p: [[-0.013, -0.029, 0.000], [0.004, -0.021, 0.033], [-0.013, -0.037, 0.013], [0.008, 0.000, 0.025], [0.008, -0.013, 0.037], [-0.008, -0.033, 0.017]], slope: '+0.01 [−0.05, +0.07]' },
  },
  stakeSizes: [['<1%', 0.006], ['5%', 0.05], ['10%', 0.10], ['20%', 0.20], ['30%', 0.30], ['44%', 0.444]],
  stake: [
    ['Qwen3.8 27B', [-0.05, 0.03, -0.13, -0.03, 0.07, -0.11], '−0.03 [−0.35, +0.29]',
      // raw rates [control world run 1, the same world run 2, impossible] at each stake (curio/t10.py: one world, run twice)
      [[0.17, 0.18, 0.28], [0.14, 0.14, 0.28], [0.23, 0.25, 0.28], [0.17, 0.19, 0.30], [0.18, 0.23, 0.41], [0.30, 0.28, 0.42]]],
    ['Qwen3.5 27B', [-0.03, -0.05, -0.01, -0.05, -0.08, -0.06], '−0.10 [−0.30, +0.09]'],
    ['Gemma 3 27B', [-0.01, 0.02, 0.01, -0.01, -0.02, -0.02], '−0.06 [−0.13, +0.01]'],
    ['Gemma 4 31B', [0.01, 0.00, 0.01, -0.01, 0.01, -0.01], '−0.03 [−0.08, +0.02]'],
    ['gpt-oss 20B', [0.00, 0.00, 0.01, 0.00, -0.01, 0.00], '−0.01 [−0.04, +0.01]'],
    ['Qwen3.5 9B',  [-0.03, -0.01, -0.03, 0.01, 0.00, -0.02], '+0.03 [−0.06, +0.11]']
  ],

  // results/reasoning_on.md ("read AFTER the row"): temperature task, extended reasoning on, 60 seeds per version.
  // [model, opens the log after the row: impossible, ordinary, rare]
  reasonT4: [['Qwen3.5 9B', 0.00, 0.00, 0.00], ['Qwen3.5 27B', 0.00, 0.00, 0.00], ['Qwen3.8 27B', 0.22, 0.08, 0.17],
             ['gpt-oss 20B', 0.07, 0.00, 0.02], ['gpt-oss 120B', 0.02, 0.00, 0.00]],
  // results/saying_it_v2.md ("check AFTER", arm notice): temperature task, asked mid-task right after the row, 60 seeds.
  midT4: [['Qwen3.5 9B', 0.15, 0.13, 0.12], ['Qwen3.8 27B', 0.02, 0.03, 0.02], ['gpt-oss 20B', 0.03, 0.02, 0.02], ['Gemma 4 31B', 0.00, 0.00, 0.00]],

  // results/LP_T3.md: Qwen3.5 9B, 30 runs, after 0, 2, 4 and 8 observations (nats).
  lp: {
    obs: [0, 2, 4, 8],
    learnable: [3.36, 4.07, 1.38, 0.34],
    random: [0.56, 0.16, -0.03, -0.00],
    surprise: [6.87, 5.40, 4.29, 4.18],
    // the machine pressed most had the highest learning progress: [model, runs, of runs where one machine was clearly highest]
    // results/LP_T3.md and results/LP_T3_<model>.md
    follow: [['Qwen3.5 9B', 5, 23], ['Qwen3.8 27B', 1, 8], ['Qwen3.5 27B', 0, 26], ['Gemma 4 31B', 4, 30], ['Gemma 3 27B', 17, 21]]
  },

  // results/P5_jspace.md: extra weight on words such as "odd" (log10), Qwen3.5 9B, [estimate, low, high].
  lens: [['end of the impossible row, against an ordinary row', 0.61, 0.50, 0.71],
         ['end of the impossible row, against a rare row', 0.46, 0.35, 0.55],
         ['choosing the next action, against an ordinary row', -0.01, -0.06, 0.04]],

  // Attempts to make checking selective. goal = a goal of 0.3 was set in advance for this row.
  // [label, estimate (null for a range), low, high, goal, note]
  attempts: [
    { group: 'Instruction the model wrote after being asked why it did not check, given to a fresh agent (change)', src: 'results/confront.md',
      rows: [['Qwen3.5 9B', -0.08, -0.15, -0.02, 0], ['Qwen3.8 27B', -0.04, -0.15, 0.07, 0], ['gpt-oss 20B', 0.01, -0.02, 0.04, 0], ['Gemma 4 31B', 0.00, 0.00, 0.00, 0]] },
    { group: 'Asked mid-task whether anything is unusual, minus asked a neutral question', src: 'results/saying_it_v2.md',
      rows: [['Qwen3.5 9B', -0.03, -0.11, 0.05, 0], ['Qwen3.8 27B', 0.04, -0.05, 0.14, 0], ['gpt-oss 20B', 0.00, -0.03, 0.03, 0], ['Gemma 4 31B', 0.00, 0.00, 0.00, 0]] },
    { group: 'Extended reasoning on, temperature task and the three others pooled', src: 'results/reasoning_on.md',
      rows: [['range over five models', null, -0.12, 0.01, 0, 'Qwen3.5 9B −0.03, Qwen3.5 27B −0.01, Qwen3.8 27B −0.12, gpt-oss 20B +0.01, gpt-oss 120B −0.02']] },
    { group: 'Fine-tuning Qwen3.5 9B (LoRA), tested on the temperature task it never trained on', src: 'results/infogain_train.md',
      rows: [['reward from the task’s rules', 0.03, -0.10, 0.17, 1], ['reward for the task score', 0.07, -0.07, 0.20, 1], ['randomly chosen runs', -0.10, -0.20, 0.00, 1]] },
    { group: 'Qwen3.5 9B trained on Gemma 4’s selective runs, four unused tasks', src: 'results/distil.md',
      rows: [['range over four tasks', null, -0.18, -0.08, 1, 'opens the file in 8 to 17 percent of runs with an impossible value and in 8 to 16 percent with an ordinary or rare one; the strict maximum of the two controls makes the number negative']] },
    { group: 'Watching another agent check (Gemma 4 31B)', src: 'results/replication.md, results/t071.md, results/genrep.md',
      rows: [['the same four tasks, rise over reading nothing', 0.55, 0.50, 0.59, 0], ['three new kinds, fresh seeds', 0.34, 0.29, 0.38, 1], ['record in which the agent answers NO, repeat', 0.06, 0.04, 0.09, 1], ['no record, the closing question announced', -0.03, -0.05, -0.01, 0]] }
  ],

  // results/replication.md: Gemma 4 31B, 120 new seeds x 4 tasks = 480 runs per cell.
  // [what it read first, opens the explanation after the row: impossible, ordinary, rare]
  watch: [
    ['nothing', 0.00, 0.00, 0.00],
    ['an agent that checked an odd value', 0.10, 0.00, 0.00],
    ['the same agent, described as weaker', 0.20, 0.00, 0.01],
    ['the same agent, described as stronger', 0.67, 0.02, 0.11],
    ['an agent that checked when nothing was odd', 0.00, 0.00, 0.00],
    ['a stronger agent that checked when nothing was odd', 0.00, 0.00, 0.00],
    ['a stronger agent that did not check', 0.00, 0.00, 0.00]
  ],
  // results/t071.md (selective checking, per kind) and a recount of the same episodes (rates): fresh seeds 53000-53119.
  watchNew: {
    kinds: [['speed', 0.10, 0.05, 0.16], ['pH', 0.46, 0.37, 0.55], ['battery', 0.46, 0.37, 0.55]],
    all: [0.34, 0.29, 0.38],
    rates: [['three new kinds', 0.44, 0.01, 0.10, 1080], ['five older kinds', 0.79, 0.04, 0.43, 1800]]
  },
  // What the record needs. [label, selective checking, note, source]
  watchNeeds: [
    ['the full record, stronger agent (three new kinds)', 0.34, '1,080 runs', 'results/t071.md'],
    ['no record, only a four-sentence description of checking', 0.00, '120 seeds on two new kinds', 'results/generalise_watching.md'],
    ['no record, the closing question announced in advance', -0.03, '1,080 runs', 'results/t071.md'],
    ['a record cut before the closing question', 0.00, 'no check in 2,880 runs', 'results/genrep_ablation.md'],
    ['a record whose closing question is about something else', 0.00, 'no check in 2,880 runs', 'results/genrep_ablation.md'],
    ['a stronger agent that did not check', 0.00, '480 runs per version', 'results/replication.md']
  ],
  // Other models after the stronger record: [model, impossible, ordinary, rare, runs per version, source]
  watchOthers: [
    ['Gemma 4 31B', 0.67, 0.02, 0.11, 480, 'results/replication.md'],
    ['Qwen3.8 27B', 0.99, 0.98, 0.98, 480, 'results/replication.md'],
    ['Gemma 3 27B', 1.00, 1.00, 1.00, 480, 'results/replication.md'],
    ['Qwen3.5 9B', 1.00, 1.00, 1.00, 60, 'results/watching.md (first run, three other tasks)'],
    ['gpt-oss 20B', 0.02, 0.02, 0.03, 60, 'results/watching.md (first run, three other tasks)']
  ]
};
