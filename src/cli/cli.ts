import readline from 'readline';
import fs from 'fs';
import path from 'path';
import { Cloak } from '../core/Cloak';
import type { Candidate } from '../types/types';

/**
 * Start the Cloak CLI interface
 */
export function startCLI() {
  // Initialize Cloak
  const cloak = new Cloak();
  
  // Configure readline interface
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  /**
   * Parse .gen command 
   */
  const parseGen = (input: string): { prompt: string; instructions: string } => {
    const bracketMatch = input.match(/\.gen\s+\[(.*?)\]\s+(.*)/s);
    return bracketMatch && bracketMatch[1] && bracketMatch[2] 
      ? { instructions: bracketMatch[1].trim(), prompt: bracketMatch[2].trim() }
      : { instructions: '', prompt: input.substring(5).trim() };
  };

  /**
   * Parse .config command
   */
  const parseConfig = (input: string): { setting: string; value: string } => {
    const parts = input.substring(8).trim().split(' ');
    return { 
      setting: parts[0] || '', 
      value: parts.slice(1).join(' ') 
    };
  };

  /**
   * Parse .save command
   */
  const parseSave = (input: string): string => {
    return input === '.save' ? 'cloak_state.json' : input.substring(6).trim();
  };

  /**
   * Parse .load command
   */
  const parseLoad = (input: string): string => {
    return input === '.load' ? 'cloak_state.json' : input.substring(6).trim();
  };
  
  /**
   * Show help text
   */
  const showHelp = () => {
    console.log('\nCommands:');
    console.log('  ?                        - Help');
    console.log('  .config                  - Show all configuration');
    console.log('  .config system [prompt]  - Show/set system prompt');
    console.log('  .config tone [style]     - Show/set creative tone');
    console.log('  .config tokens <num>     - Set max completion tokens');
    console.log('  .config temperature <num>- Set base temperature');
    console.log('  .config step <num>       - Set temperature step');
    console.log('  .config model <name>     - Set model name');
    console.log('  .config candidates <num> - Set candidate count');
    console.log('  .config reviews <num>    - Set review count');
    console.log('  .preferences             - Show preferences');
    console.log('  .gen <prompt>            - Generate content');
    console.log('  .gen [notes] <prompt>    - Generate with notes that are injected into the prompt');
    console.log('  .bootstrap               - Toggle bootstrap mode');
    console.log('  .save [filename]         - Save state to file');
    console.log('  .load [filename]         - Load state from file');
    console.log('  exit                     - Exit');
    console.log('\nRatings:');
    console.log('  0 - Reject (unacceptable)');
    console.log('  1 - Poor (acceptable but low quality)');
    console.log('  2 - Fair');
    console.log('  3 - Good');
    console.log('  4 - Great');
    console.log('  5 - Excellent\n');
  };

  // Print welcome message
  console.log("Welcome to Cloak CLI.");
  console.log("Type '?' for help or 'exit' to quit.");
  
  if (cloak.isBootstrapping()) {
    console.log("\n[BOOTSTRAPPING MODE] - Collecting initial examples.");
  }

  /**
   * Show system prompt
   */
  const showSystem = () => {
    console.log('\nSystem:');
    console.log('-------------------');
    console.log(cloak.getSystem());
    console.log('-------------------\n');
  };
  
  /**
   * Show tone setting
   */
  const showTone = () => {
    console.log('\nTone:');
    console.log('-------------------');
    console.log(cloak.getTone());
    console.log('-------------------\n');
  };

  /**
   * Show configuration
   */
  const showConfig = () => {
    const config = cloak.getConfig();
    console.log('\nConfig:');
    console.log('-------------------');
    console.log(`System: "${config.system}"`);
    console.log(`Tone: "${config.tone}"`);
    console.log(`Max Completion Tokens: ${config.maxCompletionTokens}`);
    console.log(`Temperature: ${config.temperature.toFixed(2)}`);
    console.log(`Temperature Step: ${config.temperatureStep.toFixed(2)}`);
    console.log(`Candidates: ${config.candidates}`);
    console.log(`Reviews: ${config.reviews}`);
    console.log(`Model: ${config.model}`);
    console.log('-------------------\n');
  };

  /**
   * Show stored preferences
   */
  const showPreferences = () => {
    console.log('\nPreferences:');
    console.log('-------------------');
    const preferences = cloak.getPreferences();
    if (preferences.length === 0) {
      console.log('None yet.');
    } else {
      preferences.forEach((pref, index) => {
        console.log(`[${index + 1}] Prompt: "${pref.prompt}"`);
        console.log(`    Response: "${pref.content}"`);
        console.log(`    Rating: ${pref.rating}/5\n`);
      });
    }
    console.log('-------------------\n');
  };

  /**
   * Save state to file
   */
  const saveState = (filename: string) => {
    try {
      const state = cloak.toJSON();
      const filePath = path.resolve(filename);
      fs.writeFileSync(filePath, state);
      console.log(`State saved to ${filePath}`);
    } catch (error) {
      console.error('Error saving state:', error);
    }
  };

  /**
   * Load state from file
   */
  const loadState = (filename: string) => {
    try {
      const filePath = path.resolve(filename);
      if (!fs.existsSync(filePath)) {
        console.error(`File not found: ${filePath}`);
        return;
      }
      
      const state = fs.readFileSync(filePath, 'utf-8');
      cloak.fromJSON(state);
      console.log(`State loaded from ${filePath}`);
    } catch (error) {
      console.error('Error loading state:', error);
    }
  };

  /**
   * Review candidates
   */
  const review = async (candidates: Candidate[], prompt: string) => {
    // Top candidates minus one for worst
    const topCount = Math.min(candidates.length - 1, cloak.getReviews() - 1);
    const tops = candidates.slice(0, topCount);
    const worst = candidates[candidates.length - 1];
    
    // Combine for review
    const toReview = [...tops];
    if (worst && !tops.includes(worst)) {
      toReview.push(worst);
    }
    
    for (let i = 0; i < toReview.length; i++) {
      const candidate = toReview[i];
      if (!candidate) continue;
      
      const isWorst = candidate === worst;
      
      console.log(`\nCandidate ${i+1}/${toReview.length}${isWorst ? ' (LOWEST RATED)' : ''}:`);
      console.log('-------------------');
      console.log(candidate.content);
      console.log('-------------------');
      console.log(`Temperature: ${candidate.temperature.toFixed(2)}`);
      console.log(`Expected rating: ${candidate.expected.toFixed(2)}`);
      console.log(cloak.formatDistribution(candidate.distribution));
      
      // Get user rating
      const rating = await new Promise<number>((resolve) => {
        rl.question('Rate (0-5, 0=reject): ', (input) => {
          const num = parseInt(input);
          if (!isNaN(num) && num >= 0 && num <= 5) {
            resolve(num);
          } else {
            console.log('Invalid rating, using 0.');
            resolve(0);
          }
        });
      });
      
      // Store preference
      cloak.addPreference(prompt, candidate.content, rating);
      console.log(rating === 0 
        ? 'Rejected and stored.' 
        : `Rated ${rating}/5 and stored.`);
    }
  };
  
  /**
   * Generate and review candidates
   */
  const generateAndReview = async (prompt: string, instructions: string = '') => {
    try {
      const candidates = await cloak.generate(prompt, instructions);
      
      if (candidates.length > 0) {
        await review(candidates, prompt);
      } else {
        console.log('Failed to generate candidates.');
      }
    } catch (error) {
      console.error('Error:', error);
    }
  };
  
  /**
   * Main command loop
   */
  const promptCommand = () => {
    rl.question('> ', async (input) => {
      if (input.toLowerCase() === 'exit') {
        rl.close();
        return;
      }
      
      // Process commands
      if (input === '?') {
        showHelp();
        promptCommand();
        return;
      }
      
      // Config commands (including system/tone)
      if (input.startsWith('.config')) {
        if (input === '.config') {
          showConfig();
        } else {
          const { setting, value } = parseConfig(input);
          switch (setting) {
            case 'system':
              if (value) {
                cloak.setSystem(value);
              } else {
                showSystem();
              }
              break;
            case 'tone':
              if (value) {
                cloak.setTone(value);
              } else {
                showTone();
              }
              break;
            case 'tokens':
              const tokens = parseInt(value);
              if (!isNaN(tokens) && tokens > 0) {
                cloak.setMaxCompletionTokens(tokens);
              } else {
                console.log('Tokens must be a positive number.');
              }
              break;
            case 'temperature':
              const temp = parseFloat(value);
              if (!isNaN(temp) && temp > 0) {
                cloak.setTemperature(temp);
              } else {
                console.log('Temperature must be a positive number.');
              }
              break;
            case 'step':
              const step = parseFloat(value);
              if (!isNaN(step)) {
                cloak.setTemperatureStep(step);
              } else {
                console.log('Step must be a number.');
              }
              break;
            case 'model':
              cloak.setModel(value);
              break;
            case 'candidates':
              const candidates = parseInt(value);
              if (!isNaN(candidates) && candidates > 0) {
                cloak.updateConfig({ candidates });
                console.log(`Candidates: ${candidates}`);
              } else {
                console.log('Candidates must be a positive number.');
              }
              break;
            case 'reviews':
              const reviews = parseInt(value);
              if (!isNaN(reviews) && reviews > 0) {
                cloak.updateConfig({ reviews });
                console.log(`Reviews: ${reviews}`);
              } else {
                console.log('Reviews must be a positive number.');
              }
              break;
            default:
              console.log(`Unknown setting: ${setting}`);
              console.log('Available: system, tone, tokens, temperature, step, model, candidates, reviews');
          }
        }
        promptCommand();
        return;
      }
      
      // Preferences command
      if (input === '.preferences') {
        showPreferences();
        promptCommand();
        return;
      }
      
      // Bootstrap command
      if (input === '.bootstrap') {
        if (cloak.isBootstrapping()) {
          cloak.exitBootstrap();
          console.log('Now optimizing based on preferences.');
        } else {
          cloak.setBootstrap(true);
          console.log('Now exploring for new content styles.');
        }
        promptCommand();
        return;
      }
      
      // Save command
      if (input.startsWith('.save')) {
        const filename = parseSave(input);
        saveState(filename);
        promptCommand();
        return;
      }
      
      // Load command
      if (input.startsWith('.load')) {
        const filename = parseLoad(input);
        loadState(filename);
        promptCommand();
        return;
      }
      
      // Generate command
      if (input.startsWith('.gen ')) {
        const { prompt, instructions } = parseGen(input);
        
        if (prompt) {
          if (instructions) {
            console.log(`Generating with notes: ${instructions}`);
          }
          await generateAndReview(prompt, instructions);
        } else {
          console.log('Please provide a prompt after .gen');
        }
        promptCommand();
        return;
      }
      
      // Candidates command - handle old format for backwards compatibility
      if (input.startsWith('.candidates ')) {
        const count = parseInt(input.substring(12).trim());
        if (!isNaN(count) && count > 0) {
          cloak.updateConfig({ candidates: count });
          console.log(`Candidates: ${count}`);
          console.log('(Tip: You can also use .config candidates)');
        } else {
          console.log('Please provide a positive number');
        }
        promptCommand();
        return;
      }
      
      // Reviews command - handle old format for backwards compatibility
      if (input.startsWith('.reviews ')) {
        const count = parseInt(input.substring(9).trim());
        if (!isNaN(count) && count > 0) {
          cloak.updateConfig({ reviews: count });
          console.log(`Reviews: ${count}`);
          console.log('(Tip: You can also use .config reviews)');
        } else {
          console.log('Please provide a positive number');
        }
        promptCommand();
        return;
      }

      // Legacy support for .system and .tone commands
      if (input.startsWith('.system')) {
        if (input === '.system') {
          showSystem();
        } else {
          const newPrompt = input.substring(8).trim();
          cloak.setSystem(newPrompt);
        }
        console.log('(Tip: You can also use .config system)');
        promptCommand();
        return;
      }
      
      if (input.startsWith('.tone')) {
        if (input === '.tone') {
          showTone();
        } else {
          const tone = input.substring(6).trim();
          cloak.setTone(tone);
        }
        console.log('(Tip: You can also use .config tone)');
        promptCommand();
        return;
      }

      // Regular chat
      try {
        // Check for preferences
        const preference = await cloak.detectPreference(input);
        if (preference.found) {
          cloak.addPreference(input, preference.content, preference.rating);
          console.log(`Preference detected: "${preference.content}"`);
          console.log(`Recorded with rating: ${preference.rating}/5`);
        }
        
        // Chat response
        const response = await cloak.chat(input);
        console.log('\nCloak:', response, '\n');
      } catch (error) {
        console.error('Error:', error);
      }
      
      promptCommand();
    });
  };

  // Start the command loop
  promptCommand();
} 