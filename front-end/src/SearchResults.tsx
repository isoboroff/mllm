import { List, Skeleton } from '@mui/material';

import * as React from 'react'
import { AppState, AppDispatch, State, Actions } from './App';
import SearchHit from './SearchHit';

type ResultType = {
    docs: Record<string, { [key: string]: any }>;
    scores: Array<[string, number]>,
}

function SearchResults() {
    const state = React.useContext<State | null>(AppState);
    const dispatch = React.useContext<any>(AppDispatch);
    const [results, setResults] = React.useState<ResultType | null>(null);

    // This is not endpoint specific, all that is
    // handled by the back-end.  Here in the interface
    // we don't need to know those details, it's all
    // the same.
    const send = async (question: string) => {
        setResults(null);
        fetch('/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: question })
        })
            .then(response => response.text())
            .then(txt => JSON.parse(txt))
            .then(data => {
                dispatch({ type: Actions.SET_RESPONSE, payload: data });
                setResults(data);
            })
            .catch(error => {
                console.error('Error fetching data:', error);
            });
    };

    React.useEffect(() => {
        if (state != null && state.question != null && state.question.length > 0) {
            send(state.question);
        }
    }, [state && state.question]);

    if (results) {
        const hits = results.scores.map((pair) => {
            const [doc_id, score] = pair;
            console.log(doc_id, score);
            return (
                <SearchHit doc_id={doc_id} score={score} text={results.docs[doc_id].text} />
            )
        });
        return (
            <List sx={{ width: '100%' }}>{hits}</List>
        )
    } else {
        return (
            <Skeleton variant="rounded" height='100%' />
        );
    }
}

export { SearchResults as default };
