export const singleFlight = <Input, Output>(run: (input: Input) => Promise<Output>) => {
  const flights = new Map<string, Promise<Output>>();
  return (id: string, input: Input) => {
    const current = flights.get(id);
    if (current) return current;
    const flight = run(input);
    flights.set(id, flight);
    flight.catch(() => flights.delete(id));
    return flight;
  };
};
