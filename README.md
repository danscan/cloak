# Cloak

An AI content generation system that learns your preferences through iterative feedback. Cloak implements the [DIVINER](https://diviner.net/whitepaper.pdf) paper methodology, using probabilistic rating predictions and temperature-based diversity to generate content optimized for your taste.

## How It Works

1. **Generate** - Cloak creates multiple candidates at varying temperatures for diversity
2. **Predict** - Each candidate receives a predicted rating based on your past preferences
3. **Review** - You rate top candidates to teach Cloak what you like
4. **Learn** - Cloak refines its predictions as it learns from your feedback

The system starts in **bootstrapping mode**, exploring bold and diverse content. After collecting enough ratings, it switches to **optimization mode**, focusing on generating content you'll prefer.

## Installation

```sh
bun install
```

Copy the environment file and add your OpenAI API key:

```sh
cp .env.example .env
# Edit .env and add your key
```

## Usage

Start the CLI:

```sh
bun start
```

### Commands

```
?                        Help
.gen <prompt>            Generate content
.gen [notes] <prompt>    Generate with additional instructions
.config                  View all settings
.config <setting> <val>  Set a configuration value
.preferences             View stored preferences
.bootstrap               Toggle between explore/exploit modes
.save [file]             Save state (default: cloak_state.json)
.load [file]             Load state
exit                     Quit
```

### Configuration

Available settings via `.config <setting> <value>`:

- `system` - System prompt for generation and rating
- `tone` - Creative tone for generation
- `candidates` - Number of candidates to generate (default: 5)
- `reviews` - Number of top candidates to review (default: 3)
- `temperature` - Base temperature (default: 0.7)
- `step` - Temperature increment per candidate (default: 0.15)
- `tokens` - Max completion tokens (default: 500)
- `model` - OpenAI model (default: gpt-4o)

### Rating Scale

Rate content from 0-5:

- **0** - Reject (unacceptable)
- **1** - Poor (acceptable but low quality)
- **2** - Fair
- **3** - Good
- **4** - Great
- **5** - Excellent

## Example Session

```
> .gen Write a tweet about morning coffee

Generating 5 candidates...
Candidate 1/5 - Temperature: 0.70 - Expected: 3.82

Candidate 1/3:
-------------------
nothing hits like that first sip of morning coffee ☕
-------------------
Temperature: 0.70
Expected rating: 3.82
Rating probabilities:
0: 0.0% 
1: 1.2% 
2: 8.5% #
3: 32.1% ######
4: 41.2% ########
5: 17.0% ###

Rate (0-5, 0=reject): 5
Rated 5/5 and stored.
```

## Persistence

Save your learned preferences:

```
> .save my_profile.json
```

Load them later:

```
> .load my_profile.json
```

Load the example persona to instantly adopt its writing style (dan-replybot):

```
> .load personas/dan-replybot.json
```

Personas include all configuration settings and learned preferences. Create your own by saving state after training Cloak on your desired style.

## API Usage

Use Cloak programmatically:

```typescript
import { Cloak } from './src/core/Cloak';

const cloak = new Cloak({
  system: 'You are a creative writer.',
  candidates: 5,
  reviews: 3
});

// Generate candidates
const candidates = await cloak.generate('Write a haiku about code');

// Review and rate
for (const candidate of candidates.slice(0, 3)) {
  console.log(candidate.content);
  const rating = 4; // Your rating
  cloak.addPreference('Write a haiku about code', candidate.content, rating);
}

// Save state
const state = cloak.toJSON();
```

## Key Concepts

### Temperature-Based Diversity

Cloak generates candidates at increasing temperatures (0.7, 0.85, 1.0, 1.15, 1.3) to ensure diversity. Higher temperatures produce more creative but potentially less coherent results. Incoherent high-temperature outputs are automatically cleaned.

### Probabilistic Rating

Instead of generating a single rating, Cloak extracts a probability distribution over all possible ratings (0-5) using logprobs. This provides richer signals for learning preferences.

### Bootstrap vs Optimization

- **Bootstrap** - Explore new styles with bold, diverse generation
- **Optimization** - Exploit learned preferences to maximize quality

The system automatically exits bootstrap mode after collecting 5+ ratings.

## License

Private project.