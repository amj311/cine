import express from 'express';
const route = express.Router({ mergeParams: true });

const defaultStart = 30 * 1000;
const defaultTapValue = 10 * 1000;
const defaultMaxValue = 0;

/**
 * MEDIA TIMERS
 * Current state management: one state per server, reset IF entering theater and timer is empty, otherwise keep previous times.
 * 
 * Timer Shape
 * Timer is comprised of one or more tallies, which store a certain number of seconds of viewing time.
 * Time can be added to each tally individually and is removed from all for each second of viewing time.
 * Viewing will PAUSE when any of the tallies hits zero, and resume when all are greater than zero.
 * All tallies will be paused while viewing is paused.
 */

// For now just storing timer state in memory
const TimerState = {
	running: false,
	status: 'CLEAR',
	config: {
		maxTime_ms: defaultMaxValue,
		startTime_ms: defaultStart,
		tapValue_ms: defaultTapValue,
	},
	tallies: [{
		id: 'default',
		name: '',
		timeLeft_ms: defaultStart,
		totalTime_ms: defaultStart,
	}]
}

let tickerInterval = 0 as any;
const tickInterval_ms = 1000;

function startInterval() {
	if (tickerInterval) {
		clearInterval(tickerInterval);
	}
	tickerInterval = setInterval(() => {
		// decrease time
		for (const tally of TimerState.tallies) {
			tally.timeLeft_ms = Math.max(0, tally.timeLeft_ms - tickInterval_ms);
		}
		// pause if ANY tally hits zero
		if (!TimerState.running || TimerState.tallies.some(t => t.timeLeft_ms <= 0)) {
			clearInterval(tickerInterval);
			tickerInterval = 0;
			TimerState.running = false;
		}
	}, tickInterval_ms)
}

function runTimer() {
	TimerState.running = true;
	startInterval();
}

route.get('/', (req, res) => {
	res.send({
		success: true,
		data: TimerState,
	});
});

route.put('/add/:timerId', (req, res) => {
	const timerId = req.params.timerId || 'default';
	const timeToAdd = req.body.time || TimerState.config.tapValue_ms;
	const tally = TimerState.tallies.find(t => t.id === timerId);

	if (!tally) {
		throw new Error("Could not find tally to add time to!");
	}

	tally.timeLeft_ms = Math.min(TimerState.config.maxTime_ms || Infinity, tally.timeLeft_ms + timeToAdd);

	// Increase total time if necessary
	if (tally.timeLeft_ms > tally.totalTime_ms) {
		tally.totalTime_ms = tally.timeLeft_ms;
	}
	runTimer();

	res.send({
		success: true,
		data: TimerState,
	})
})

route.put('/start', (req, res) => {
	// Set all tallies
	if (req.body.timeLeft_ms) {
		for (const tally of TimerState.tallies) {
			tally.totalTime_ms = req.body.timeLeft_ms;
			tally.timeLeft_ms = req.body.timeLeft_ms;
		}
	}
	runTimer();

	res.send({
		success: true,
		data: TimerState,
	})
})

route.put('/reset', (req, res) => {
	TimerState.running = false;

	// set all tallies to 1/1 indicating a null state
	// hackish way to set the UI to a full circle
	for (const tally of TimerState.tallies) {
		tally.timeLeft_ms = 1;
		tally.totalTime_ms = 1;
	}
	
	if (tickerInterval) {
		clearInterval(tickerInterval);
	}

	res.send({
		success: true,
		data: TimerState,
	})
})

route.put('/pause', (req, res) => {
	TimerState.running = false;

	res.send({
		success: true,
		data: TimerState,
	})
})

route.put('/config', (req, res) => {
	TimerState.config.maxTime_ms = req.body.maxTime_ms;
	TimerState.config.startTime_ms = req.body.startTime_ms;
	TimerState.config.tapValue_ms = req.body.tapValue_ms;

	res.send({
		success: true,
		data: TimerState,
	})
})

route.put('/tallies', (req, res) => {
	const tallies = req.body;

	if (!Array.isArray(tallies)) {
		throw new Error("Misconfigured")
	}

	// filter to only matching ids
	TimerState.tallies = tallies;

	res.send({
		success: true,
		data: TimerState,
	})
})


export default route;