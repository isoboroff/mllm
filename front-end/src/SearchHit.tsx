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
                primary={props.doc_id}
                secondary={`Score: ${props.score}`}
                onClick={() => alert(props.text)}
            />
        </ListItem>
    );
}

export { SearchHit as default };
