import { createEmptyCard, fsrs, generatorParameters, Rating } from 'ts-fsrs';
const scheduler = fsrs(generatorParameters({ enable_fuzz: true, maximum_interval: 180 }));
export function initNewFsrsCard(now = new Date()) {
    const card = createEmptyCard(now);
    return serializeCard(card);
}
export function reviewFsrsCard(cardState, rating, now = new Date()) {
    const card = {
        due: new Date(cardState.due),
        stability: cardState.stability,
        difficulty: cardState.difficulty,
        scheduled_days: cardState.scheduledDays,
        reps: cardState.reps,
        lapses: cardState.lapses,
        learning_steps: 0,
        state: cardState.state,
        last_review: cardState.lastReview ? new Date(cardState.lastReview) : undefined,
    };
    const ratingMap = {
        1: Rating.Again,
        2: Rating.Hard,
        3: Rating.Good,
        4: Rating.Easy,
    };
    return serializeCard(scheduler.repeat(card, now)[ratingMap[rating]].card);
}
function serializeCard(card) {
    return {
        due: card.due.toISOString(),
        stability: card.stability,
        difficulty: card.difficulty,
        scheduledDays: card.scheduled_days,
        reps: card.reps,
        lapses: card.lapses,
        state: card.state,
        lastReview: card.last_review?.toISOString(),
    };
}
