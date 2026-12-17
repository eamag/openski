export const lifts = {
	type: {
		cable_car: 'Cable car',
		gondola: 'Gondola',
		mixed_lift: 'Chondola',
		chair_lift: 'Chairlift',
		't-bar': 'T-bar',
		'j-bar': 'J-bar',
		platter: 'Platter lift',
		drag_lift: 'Drag lift',
		rope_tow: 'Rope tow',
		magic_carpet: 'Magic carpet'
	},
	/** "8-seat chairlift"; `typeName` is one of `type` above. */
	detail: {
		open: 'Lift details',
		back: 'Back to the map',
		vertical: 'Vertical',
		rideTime: 'Ride time',
		speed: 'Speed',
		capacity: 'Capacity',
		stations: 'Stations',
		showOnMap: 'Show on map',
		count: (position: number, total: number) => `Lift ${position} of ${total}`,
		notFound: 'That lift is not on this map.'
	},
	withSeats: (seats: number, typeName: string) => `${seats}-seat ${typeName.toLowerCase()}`
};
