import { ListItem, ListItemText } from "@mui/material";

export type SearchHitProps = {
    doc_id: string,
    score: number,
    text: string
}

function SearchHit(props: SearchHitProps) {
    return (
        <ListItem>
            <ListItemText
                primary={`${props.text.substring(0, 50)}...`}
                secondary={`Score: ${props.score.toFixed(4)}`}
                onClick={() => alert(props.text)}
            />
        </ListItem>
    );
}

export { SearchHit as default };
